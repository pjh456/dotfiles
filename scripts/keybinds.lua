-- Export keybindings from etc/.config/hypr/bindings.lua and keep the
-- generated README tables in sync.
--
-- Usage:
--   lua5.4 scripts/keybinds.lua --json [FILE]   export normalized JSON
--   lua5.4 scripts/keybinds.lua --write         update README key tables
--   lua5.4 scripts/keybinds.lua --check         fail if README tables drifted

local function dirname(path)
	return path:match("^(.*)[/\\][^/\\]+$") or "."
end

local script_dir = dirname(arg[0])
local repo_root = script_dir .. "/.."
local bindings_path = repo_root .. "/etc/.config/hypr/bindings.lua"
local readme_en = repo_root .. "/README.md"
local readme_zh = repo_root .. "/docs/README-zh.md"

local BEGIN_MARKER = "<!-- keybinds:begin -->"
local END_MARKER = "<!-- keybinds:end -->"

local function read_file(path)
	local file, err = io.open(path, "r")
	if not file then
		error("cannot read " .. path .. ": " .. tostring(err), 0)
	end
	local content = file:read("a")
	file:close()
	return content
end

local function write_file(path, content)
	local tmp = path .. ".tmp"
	local file, err = io.open(tmp, "w")
	if not file then
		error("cannot write " .. tmp .. ": " .. tostring(err), 0)
	end
	file:write(content)
	file:close()
	local ok, rename_err = os.rename(tmp, path)
	if not ok then
		os.remove(tmp)
		error("cannot replace " .. path .. ": " .. tostring(rename_err), 0)
	end
end

local function load_bindings()
	local chunk, err = loadfile(bindings_path)
	if not chunk then
		error(err, 0)
	end
	local data = chunk()
	if type(data) ~= "table" or type(data.bindings) ~= "table" or type(data.submaps) ~= "table" then
		error(bindings_path .. " must return { bindings = ..., submaps = ... }", 0)
	end
	return data
end

-- Normalized export ---------------------------------------------------------

local function normalize_action(binding)
	if binding.exec ~= nil then
		local action = { type = "exec", cmd = binding.exec }
		if binding.notify ~= nil then
			action.notify = {
				level = binding.notify.level,
				title = binding.notify.title,
				message = binding.notify.message,
			}
		end
		return action
	elseif binding.dsp ~= nil then
		local action = { type = "dsp", path = binding.dsp }
		if binding.args ~= nil then
			action.args = binding.args
		end
		return action
	elseif binding.handler ~= nil then
		return { type = "handler", name = binding.handler }
	end
	error("binding " .. tostring(binding.keys) .. " has no action", 0)
end

local function normalize_i18n(value, field, keys)
	if type(value) ~= "table" or type(value.en) ~= "string" or type(value.zh) ~= "string" then
		error("binding " .. tostring(keys) .. " has invalid " .. field, 0)
	end
	return { en = value.en, zh = value.zh }
end

local function normalize_binding(binding)
	if type(binding.keys) ~= "string" then
		error("binding without keys", 0)
	end
	local options = {}
	if binding.options ~= nil then
		for key, value in pairs(binding.options) do
			options[key] = value
		end
	end
	return {
		keys = binding.keys,
		group = binding.group,
		title = normalize_i18n(binding.title, "title", binding.keys),
		desc = normalize_i18n(binding.desc, "desc", binding.keys),
		action = normalize_action(binding),
		options = options,
	}
end

local function build_export(data)
	local export = { bindings = {}, submaps = {} }
	for _, binding in ipairs(data.bindings) do
		export.bindings[#export.bindings + 1] = normalize_binding(binding)
	end
	local names = {}
	for name in pairs(data.submaps) do
		names[#names + 1] = name
	end
	table.sort(names)
	for _, name in ipairs(names) do
		local submap = data.submaps[name]
		if type(submap) ~= "table" or type(submap.bindings) ~= "table" then
			error("submap " .. tostring(name) .. " is missing bindings", 0)
		end
		local bindings = {}
		for _, binding in ipairs(submap.bindings) do
			bindings[#bindings + 1] = normalize_binding(binding)
		end
		export.submaps[name] = {
			title = normalize_i18n(submap.title, "title", name),
			desc = normalize_i18n(submap.desc, "desc", name),
			bindings = bindings,
		}
	end
	return export
end

local JSON_ESCAPES = {
	['"'] = '\\"',
	["\\"] = "\\\\",
	["\b"] = "\\b",
	["\f"] = "\\f",
	["\n"] = "\\n",
	["\r"] = "\\r",
	["\t"] = "\\t",
}

local function json_string(value)
	return '"'
		.. value:gsub('[%z\1-\31\\"]', function(char)
			return JSON_ESCAPES[char] or string.format("\\u%04x", char:byte())
		end)
		.. '"'
end

local function is_array(value)
	local count = 0
	for key in pairs(value) do
		if type(key) ~= "number" or key < 1 or key % 1 ~= 0 then
			return false
		end
		count = count + 1
	end
	return count > 0 and count == #value
end

local function json_encode(value, indent)
	indent = indent or ""
	local kind = type(value)
	if kind == "string" then
		return json_string(value)
	elseif kind == "number" or kind == "boolean" then
		return tostring(value)
	elseif kind == "table" then
		if is_array(value) then
			local parts = {}
			for _, item in ipairs(value) do
				parts[#parts + 1] = indent .. "  " .. json_encode(item, indent .. "  ")
			end
			return "[\n" .. table.concat(parts, ",\n") .. "\n" .. indent .. "]"
		end
		local keys = {}
		for key in pairs(value) do
			keys[#keys + 1] = key
		end
		table.sort(keys, function(a, b)
			return tostring(a) < tostring(b)
		end)
		if #keys == 0 then
			return "{}"
		end
		local parts = {}
		for _, key in ipairs(keys) do
			parts[#parts + 1] = indent .. "  " .. json_string(tostring(key)) .. ": " .. json_encode(value[key], indent .. "  ")
		end
		return "{\n" .. table.concat(parts, ",\n") .. "\n" .. indent .. "}"
	end
	error("cannot encode JSON value of type " .. kind, 0)
end

-- Markdown generation -------------------------------------------------------

local MOD_DISPLAY = {
	SUPER = "Super",
	SHIFT = "Shift",
	Shift = "Shift",
	CTRL = "Ctrl",
	Ctrl = "Ctrl",
	ALT = "Alt",
	Alt = "Alt",
}

local function display_keys(keys)
	local tokens = {}
	for raw in keys:gmatch("[^+]+") do
		local token = raw:match("^%s*(.-)%s*$")
		tokens[#tokens + 1] = MOD_DISPLAY[token] or token
	end
	return table.concat(tokens, " + ")
end

local function common_prefix(strings)
	local prefix = strings[1] or ""
	for index = 2, #strings do
		local other = strings[index]
		local length = 1
		while length <= #prefix and length <= #other and prefix:byte(length) == other:byte(length) do
			length = length + 1
		end
		prefix = prefix:sub(1, length - 1)
		if prefix == "" then
			break
		end
	end
	return prefix
end

local function collapse_keys(bindings)
	if #bindings == 1 then
		return display_keys(bindings[1].keys)
	end
	local displayed = {}
	for _, binding in ipairs(bindings) do
		displayed[#displayed + 1] = display_keys(binding.keys)
	end

	-- Consecutive key numbers, e.g. Super + 1-5.
	local prefix_num, first_num, last_num, numeric = nil, nil, nil, true
	for index, binding in ipairs(bindings) do
		local prefix, number = binding.keys:match("^(.-)(%d+)$")
		number = tonumber(number)
		if not prefix or not number then
			numeric = false
			break
		end
		if index == 1 then
			prefix_num, first_num, last_num = prefix, number, number
		elseif prefix ~= prefix_num or number ~= last_num + 1 then
			numeric = false
			break
		else
			last_num = number
		end
	end
	if numeric and last_num > first_num then
		local first_display = displayed[1]
		local suffix = tostring(first_num)
		return first_display:sub(1, #first_display - #suffix) .. first_num .. "-" .. last_num
	end

	local prefix = common_prefix(displayed)
	if #prefix > 0 then
		local tails = {}
		local single_words = true
		for _, item in ipairs(displayed) do
			local tail = item:sub(#prefix + 1)
			tails[#tails + 1] = tail
			if tail == "" or not tail:match("^[%a]+$") then
				single_words = false
			end
		end
		if prefix:match(" $") and single_words then
			return prefix .. table.concat(tails, "/")
		end
		local raw_keys = {}
		for _, binding in ipairs(bindings) do
			raw_keys[#raw_keys + 1] = binding.keys
		end
		local raw_prefix = common_prefix(raw_keys)
		if #raw_prefix >= 2 then
			return raw_prefix .. "*"
		end
	end
	return table.concat(displayed, " / ")
end

local function row_id(binding)
	return table.concat({
		binding.group or "",
		binding.title and binding.title.en or "",
		binding.title and binding.title.zh or "",
		binding.desc and binding.desc.en or "",
		binding.desc and binding.desc.zh or "",
	}, "\0")
end

local function build_rows(bindings)
	local rows = {}
	local by_id = {}
	for _, binding in ipairs(bindings) do
		local id = row_id(binding)
		local row = by_id[id]
		if not row then
			row = { binding = binding, items = {} }
			by_id[id] = row
			rows[#rows + 1] = row
		end
		row.items[#row.items + 1] = binding
	end
	for _, row in ipairs(rows) do
		row.keys = collapse_keys(row.items)
	end
	return rows
end

local function char_width(codepoint)
	if codepoint >= 0x2E80 then
		return 2
	end
	return 1
end

local function display_width(text)
	local width = 0
	for _, codepoint in utf8.codes(text) do
		width = width + char_width(codepoint)
	end
	return width
end

local function pad(text, width)
	return text .. string.rep(" ", width - display_width(text))
end

local function generate_markdown(data, lang)
	local headers = lang == "zh" and { "按键", "功能" } or { "Key", "Action" }
	local rows = {}
	local key_width = display_width(headers[1])
	local action_width = display_width(headers[2])
	for _, row in ipairs(build_rows(data.bindings)) do
		local binding = row.binding
		if type(binding.desc) ~= "table" or type(binding.desc[lang]) ~= "string" then
			error("binding " .. tostring(binding.keys) .. " is missing desc." .. lang, 0)
		end
		local key_cell = "`" .. row.keys .. "`"
		local action_cell = binding.desc[lang]:gsub("|", "\\|")
		rows[#rows + 1] = { key_cell, action_cell }
		key_width = math.max(key_width, display_width(key_cell))
		action_width = math.max(action_width, display_width(action_cell))
	end
	local function line(key_cell, action_cell)
		return "| " .. pad(key_cell, key_width) .. " | " .. pad(action_cell, action_width) .. " |"
	end
	local lines = {
		line(headers[1], headers[2]),
		"| " .. string.rep("-", key_width) .. " | " .. string.rep("-", action_width) .. " |",
	}
	for _, row in ipairs(rows) do
		lines[#lines + 1] = line(row[1], row[2])
	end
	return table.concat(lines, "\n") .. "\n"
end

local function find_markers(content, path)
	local begin_start, begin_end = content:find(BEGIN_MARKER, 1, true)
	if not begin_start then
		error(path .. ": missing " .. BEGIN_MARKER, 0)
	end
	local end_start, end_end = content:find(END_MARKER, begin_end + 1, true)
	if not end_start then
		error(path .. ": missing " .. END_MARKER, 0)
	end
	return begin_end, end_start, end_end
end

local function replace_region(content, block, path)
	local begin_end, end_start = find_markers(content, path)
	return content:sub(1, begin_end) .. "\n" .. block .. content:sub(end_start)
end

local function check_file(path, block)
	local content = read_file(path)
	local begin_end, end_start = find_markers(content, path)
	local current = content:sub(begin_end + 1, end_start - 1)
	if current ~= "\n" .. block then
		return false
	end
	return true
end

local function usage()
	io.write([[
Usage: lua5.4 scripts/keybinds.lua <mode>

  --json [FILE]   print normalized keybindings JSON, or write it to FILE
  --write         regenerate keybinding tables in README.md and docs/README-zh.md
  --check         verify both README tables match bindings.lua (exit 1 on drift)
]])
end

local function main()
	local mode = arg[1] or "--help"
	if mode == "--help" or mode == "-h" then
		usage()
		return 0
	end
	if mode == "--write" or mode == "--check" then
		local data = load_bindings()
		local blocks = {
			{ path = readme_en, block = generate_markdown(data, "en") },
			{ path = readme_zh, block = generate_markdown(data, "zh") },
		}
		if mode == "--write" then
			for _, item in ipairs(blocks) do
				local content = read_file(item.path)
				local updated = replace_region(content, item.block, item.path)
				write_file(item.path, updated)
				io.write("updated " .. item.path .. "\n")
			end
			return 0
		end
		local stale = false
		for _, item in ipairs(blocks) do
			if not check_file(item.path, item.block) then
				io.stderr:write(item.path .. ": keybinding table is out of date\n")
				stale = true
			end
		end
		if stale then
			io.stderr:write("run: lua5.4 scripts/keybinds.lua --write\n")
			return 1
		end
		io.write("keybinding docs up to date\n")
		return 0
	end
	if mode == "--json" then
		local data = load_bindings()
		local encoded = json_encode(build_export(data)) .. "\n"
		local output_path = arg[2]
		if output_path and output_path ~= "" then
			write_file(output_path, encoded)
		else
			io.write(encoded)
		end
		return 0
	end
	io.stderr:write("error: unknown mode: " .. tostring(mode) .. "\n")
	usage()
	return 2
end

local ok, code = pcall(main)
if not ok then
	io.stderr:write("error: " .. tostring(code) .. "\n")
	os.exit(1)
end
os.exit(code or 0)
