-- Keybinding normalization and README table generation shared by
-- scripts/keybinds.lua and scripts/desktop.lua.

local M = {}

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

function M.load(path)
	local chunk, err = loadfile(path)
	if not chunk then
		error(err, 0)
	end
	local data = chunk()
	if type(data) ~= "table" or type(data.bindings) ~= "table" or type(data.submaps) ~= "table" then
		error(path .. " must return { bindings = ..., submaps = ... }", 0)
	end
	return data
end

function M.build_export(data)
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

function M.generate_markdown(data, lang)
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

return M
