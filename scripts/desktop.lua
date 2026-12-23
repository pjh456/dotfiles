-- Export the desktop configuration bundle (keybindings, Hyprland
-- appearance, waybar and swaync styles) for the tutorial build.
--
-- Usage:
--   lua5.4 scripts/desktop.lua --json [FILE]   print or write bundle JSON
--   lua5.4 scripts/desktop.lua --help           show this usage text

local function dirname(path)
	return path:match("^(.*)[/\\][^/\\]+$") or "."
end

local script_dir = dirname(arg[0])
local repo_root = script_dir .. "/.."

package.path = script_dir .. "/lib/?.lua;" .. package.path

local desktop = require("desktop")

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

local function usage()
	io.write([[
Usage: lua5.4 scripts/desktop.lua <mode>

  --json [FILE]   print the desktop config bundle JSON, or write it to FILE
  --help         show this usage text

The bundle contains keybindings, Hyprland appearance, waybar config/style
and swaync style read from etc/.config.
]])
end

local function main()
	local mode = arg[1] or "--help"
	if mode == "--help" or mode == "-h" then
		usage()
		return 0
	end
	if mode == "--json" then
		local encoded = desktop.encode(desktop.build(repo_root))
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
