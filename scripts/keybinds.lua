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

package.path = script_dir .. "/lib/?.lua;" .. package.path

local json = require("json")
local keybinds = require("keybinds")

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
		local data = keybinds.load(bindings_path)
		local blocks = {
			{ path = readme_en, block = keybinds.generate_markdown(data, "en") },
			{ path = readme_zh, block = keybinds.generate_markdown(data, "zh") },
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
		local data = keybinds.load(bindings_path)
		local encoded = json.encode(keybinds.build_export(data)) .. "\n"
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
