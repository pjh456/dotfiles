-- Unit test for etc/.config/hypr/keys.lua with a stub Hyprland `hl` API.
-- Run with: lua5.4 scripts/test-keybinds.lua

local function dirname(path)
	return path:match("^(.*)[/\\][^/\\]+$") or "."
end

local script_dir = dirname(arg[0])
local hypr_dir = script_dir .. "/../etc/.config/hypr"
package.path = hypr_dir .. "/?.lua;" .. package.path

local binds = {}
local submaps = {}
local events = {}
local commands = {}
local active_window = nil
local current_submap = ""

local function dsp(name)
	return function(...)
		return { kind = "dsp", name = name, args = table.pack(...) }
	end
end

_G.hl = {
	dsp = {
		exec_cmd = function(cmd)
			return { kind = "exec", cmd = cmd }
		end,
		exit = dsp("exit"),
		focus = dsp("focus"),
		submap = dsp("submap"),
		window = {
			close = dsp("window.close"),
			fullscreen = dsp("window.fullscreen"),
			move = dsp("window.move"),
			resize = dsp("window.resize"),
		},
	},
	bind = function(keys, action, opts)
		binds[#binds + 1] = {
			keys = keys,
			action = action,
			opts = opts,
			submap = current_submap,
		}
	end,
	define_submap = function(name, fn)
		submaps[#submaps + 1] = name
		local previous = current_submap
		current_submap = name
		fn()
		current_submap = previous
	end,
	on = function(event, callback)
		events[event] = callback
	end,
	get_active_window = function()
		return active_window
	end,
	exec_cmd = function(cmd)
		commands[#commands + 1] = cmd
	end,
}

assert(loadfile(hypr_dir .. "/keys.lua"))()

local function fail(message)
	error("test-keybinds: " .. message, 2)
end

local function expect(condition, message)
	if not condition then
		fail(message)
	end
end

local function find_bind(keys, submap)
	submap = submap or ""
	local matches = {}
	for _, bind in ipairs(binds) do
		if bind.keys == keys and bind.submap == submap then
			matches[#matches + 1] = bind
		end
	end
	expect(#matches == 1, "expected one bind for " .. submap .. ":" .. keys .. ", got " .. #matches)
	return matches[1]
end

local function expect_exec(keys, cmd, submap)
	local bind = find_bind(keys, submap)
	expect(bind.action.kind == "exec", keys .. " should be exec")
	expect(bind.action.cmd == cmd, keys .. " command mismatch")
	return bind
end

local function expect_dsp(keys, name, submap)
	local bind = find_bind(keys, submap)
	expect(bind.action.kind == "dsp", keys .. " should be a dispatcher")
	expect(bind.action.name == name, keys .. " dispatcher should be " .. name)
	return bind
end

expect(#binds == 39, "expected 39 registered binds, got " .. #binds)
expect(#submaps == 1 and submaps[1] == "resize", "expected only resize submap")

local global_count, submap_count = 0, 0
for _, bind in ipairs(binds) do
	if bind.submap == "" then
		global_count = global_count + 1
	elseif bind.submap == "resize" then
		submap_count = submap_count + 1
	end
end
expect(global_count == 33, "expected 33 global binds, got " .. global_count)
expect(submap_count == 6, "expected 6 resize binds, got " .. submap_count)

expect_exec("SUPER + Return", "foot")
expect_dsp("SUPER + Q", "window.close")
expect_dsp("SUPER + Escape", "exit")
expect_exec("SUPER + Space", "~/.local/bin/dotctl rofi -show drun")
expect_exec("SUPER + V", "~/.local/bin/dotctl menu clipboard")
expect_exec("SUPER + W", "~/.local/bin/dotctl weather --forecast")
expect_exec("SUPER + N", "swaync-client -t -sw")
expect_exec("SUPER + L", "~/.local/bin/dotctl menu power")
expect_exec("Alt + Tab", "hyprswitch simple")
local screenshot = expect_exec(
	"Ctrl + Alt + A",
	"hyprshot -m region --freeze --clipboard-only && cliphist store"
)
expect(screenshot.opts == nil, "screenshot should not repeat")
expect_dsp("SUPER + F", "window.fullscreen")
expect_dsp("SUPER + R", "submap")

local directions = { { "Left", "left" }, { "Right", "right" }, { "Up", "up" }, { "Down", "down" } }
for _, pair in ipairs(directions) do
	local bind = expect_dsp("SUPER + " .. pair[1], "focus")
	expect(bind.action.args[1].direction == pair[2], "focus direction mismatch for " .. pair[1])
end

for _, submap in ipairs({ "Left", "Right", "Up", "Down" }) do
	local bind = expect_dsp(submap, "window.resize", "resize")
	expect(bind.opts and bind.opts.repeating == true, submap .. " resize should repeat")
end
for _, spec in ipairs({
	{ "Left", -30, 0 },
	{ "Right", 30, 0 },
	{ "Up", 0, -30 },
	{ "Down", 0, 30 },
}) do
	local bind = find_bind(spec[1], "resize")
	expect(bind.action.args[1].x == spec[2] and bind.action.args[1].y == spec[3], "resize args mismatch")
	expect(bind.action.args[1].relative == true, "resize should be relative")
end
local reset_super = expect_dsp("SUPER + R", "submap", "resize")
expect(reset_super.action.args[1] == "reset", "SUPER + R in resize should reset")
local reset_escape = expect_dsp("Escape", "submap", "resize")
expect(reset_escape.action.args[1] == "reset", "Escape in resize should reset")

for i = 1, 5 do
	local focus = expect_dsp("SUPER + " .. i, "focus")
	expect(focus.action.args[1].workspace == i, "workspace focus mismatch for " .. i)
	local move = expect_dsp("SUPER + Shift + " .. i, "window.move")
	expect(move.action.args[1].workspace == i, "workspace move mismatch for " .. i)
end

local media = {
	{ "XF86AudioRaiseVolume", "~/.local/bin/dotctl osd volume up", true },
	{ "XF86AudioLowerVolume", "~/.local/bin/dotctl osd volume down", true },
	{ "XF86AudioMute", "~/.local/bin/dotctl osd volume mute", false },
	{ "XF86MonBrightnessUp", "~/.local/bin/dotctl osd brightness up", true },
	{ "XF86MonBrightnessDown", "~/.local/bin/dotctl osd brightness down", true },
}
for _, item in ipairs(media) do
	local bind = expect_exec(item[1], item[2])
	local repeating = bind.opts and bind.opts.repeating == true or false
	expect(repeating == item[3], "repeating mismatch for " .. item[1])
end

local emoji = find_bind("SUPER + period")
expect(type(emoji.action) == "function", "emoji bind should be a handler function")
for _, case in ipairs({
	{ window = nil, label = "nil" },
	{ window = { class = "" }, label = "" },
	{ window = { class = "foot" }, label = "foot" },
}) do
	active_window = case.window
	commands = {}
	emoji.action()
	expect(
		#commands == 1 and commands[1] == "~/.local/bin/dotctl menu emoji",
		"emoji command mismatch for class " .. case.label
	)
end
for _, class in ipairs({ "QQ", "qq", "linuxqq", "com.tencent.qq" }) do
	active_window = { class = class }
	commands = {}
	emoji.action()
	expect(
		#commands == 1 and commands[1] == "~/.local/bin/dotctl menu emoji --paste",
		"emoji paste command mismatch for class " .. class
	)
end
active_window = nil

local reload = find_bind("SUPER + F5")
expect(type(reload.action) == "function", "reload bind should be a handler function")
commands = {}
reload.action()
expect(#commands == 2, "reload should run two commands, got " .. #commands)
expect(
	commands[1] == "hyprctl reload && ~/.local/bin/dotctl reload waybar",
	"reload command mismatch"
)
expect(
	commands[2] == "notify-send -i dialog-ok 'Config' 'Reloaded'",
	"reload notification mismatch"
)

local on_submap = events["keybinds.submap"]
expect(type(on_submap) == "function", "missing keybinds.submap event handler")
commands = {}
on_submap("resize")
expect(
	#commands == 1 and commands[1] == "notify-send -i dialog-information 'Resize' 'Mode on'",
	"resize mode-on notification mismatch"
)
commands = {}
on_submap("")
expect(
	#commands == 1 and commands[1] == "notify-send -i dialog-information 'Resize' 'Mode off'",
	"resize mode-off notification mismatch"
)
commands = {}
on_submap("other")
expect(#commands == 0, "unrelated submap event should not notify")

io.write("test-keybinds: ok (39 binds, 33 global, 6 resize)\n")
