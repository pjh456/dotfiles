-- Build the unified desktop data bundle consumed by the tutorial build.

local json = require("json")
local keybinds = require("keybinds")

local M = {}

local function read_file(path)
	local file, err = io.open(path, "r")
	if not file then
		error("cannot read " .. path .. ": " .. tostring(err), 0)
	end
	local content = file:read("a")
	file:close()
	return content
end

local function load_appearance(path)
	local chunk, err = loadfile(path)
	if not chunk then
		error(err, 0)
	end
	local appearance = chunk()
	if
		type(appearance) ~= "table"
		or type(appearance.general) ~= "table"
		or type(appearance.decoration) ~= "table"
	then
		error(path .. " must return { general = ..., decoration = ... }", 0)
	end
	return {
		general = appearance.general,
		decoration = appearance.decoration,
	}
end

function M.build(repo_root)
	local hypr_dir = repo_root .. "/etc/.config/hypr"
	local waybar_dir = repo_root .. "/etc/.config/waybar"
	local swaync_dir = repo_root .. "/etc/.config/swaync"

	local waybar_config = read_file(waybar_dir .. "/config"):gsub("%s+$", "")
	return {
		bindings = keybinds.build_export(keybinds.load(hypr_dir .. "/bindings.lua")),
		appearance = load_appearance(hypr_dir .. "/appearance.lua"),
		waybar = {
			config = json.raw(waybar_config),
			styleCss = read_file(waybar_dir .. "/style.css"),
		},
		swaync = {
			styleCss = read_file(swaync_dir .. "/style.css"),
		},
	}
end

function M.encode(bundle)
	return json.encode(bundle) .. "\n"
end

return M
