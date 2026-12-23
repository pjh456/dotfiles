-- Unit test for scripts/lib/desktop.lua and the exported data sources.
-- Run with: lua5.4 scripts/test-desktop.lua

local function dirname(path)
	return path:match("^(.*)[/\\][^/\\]+$") or "."
end

local script_dir = dirname(arg[0])
local repo_root = script_dir .. "/.."

package.path = script_dir .. "/lib/?.lua;" .. package.path

local desktop = require("desktop")

local function fail(message)
	error("test-desktop: " .. message, 2)
end

local function expect(condition, message)
	if not condition then
		fail(message)
	end
end

local function read_file(path)
	local file, err = io.open(path, "r")
	if not file then
		error("cannot read " .. path .. ": " .. tostring(err), 0)
	end
	local content = file:read("a")
	file:close()
	return content
end

local bundle = desktop.build(repo_root)

-- Hyprland appearance
local general = bundle.appearance.general
local decoration = bundle.appearance.decoration
expect(general.gaps_in == 6, "general.gaps_in should be 6")
expect(general.gaps_out == 12, "general.gaps_out should be 12")
expect(general.border_size == 2, "general.border_size should be 2")
expect(general.layout == "dwindle", "general.layout should be dwindle")
local col = general.col
expect(col.active_border.angle == 45, "active_border angle should be 45")
expect(
	#col.active_border.colors == 2
		and col.active_border.colors[1] == "rgba(89b4faee)"
		and col.active_border.colors[2] == "rgba(cba6f7ee)",
	"active_border gradient colors mismatch"
)
expect(col.inactive_border == "rgba(45475aaa)", "inactive_border mismatch")
expect(decoration.rounding == 12, "decoration.rounding should be 12")
expect(decoration.blur.enabled == true and decoration.blur.size == 6, "blur settings mismatch")
expect(decoration.blur.noise == 0.0117 and decoration.blur.vibrancy == 0.1696, "blur tuning mismatch")
expect(decoration.shadow.enabled == true and decoration.shadow.range == 18, "shadow settings mismatch")
expect(decoration.shadow.color == "rgba(11111b99)", "shadow color mismatch")
expect(decoration.dim_inactive == true and decoration.dim_strength == 0.06, "dim settings mismatch")

-- Waybar and swaync style/data sources
local waybar_config = read_file(repo_root .. "/etc/.config/waybar/config"):gsub("%s+$", "")
local waybar_style = read_file(repo_root .. "/etc/.config/waybar/style.css")
local swaync_style = read_file(repo_root .. "/etc/.config/swaync/style.css")
expect(bundle.waybar.config.__json_raw == waybar_config, "waybar config should embed the raw config file")
expect(bundle.waybar.styleCss == waybar_style, "waybar styleCss should equal the source file")
expect(bundle.swaync.styleCss == swaync_style, "swaync styleCss should equal the source file")

-- Keybinding sub-export
expect(#bundle.bindings.bindings == 33, "expected 33 global binds")
expect(bundle.bindings.submaps.resize ~= nil, "expected resize submap")
expect(#bundle.bindings.submaps.resize.bindings == 6, "expected 6 resize binds")

io.write("test-desktop: ok (appearance, waybar, swaync, 33 global + 6 resize binds)\n")
