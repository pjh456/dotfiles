-- Loads declarative keybinding data from bindings.lua and registers it with
-- Hyprland. All runtime behavior (handlers, option/action resolution) lives
-- here so bindings.lua stays pure data.

local notify = require("notify")
local config = require("bindings")

local function fail(message)
	error("keybinds: " .. message, 0)
end

-- Canonical keys in bindings.lua are human-readable. Hyprland accepts
-- Escape/Left/Shift directly (verified with --verify-config); only the
-- period symbol needs Hyprland's keysym name.
local KEY_ALIASES = {
	["SUPER + ."] = "SUPER + period",
}

local function hypr_keys(keys)
	return KEY_ALIASES[keys] or keys
end

local handlers = {}

-- Color emoji picker (Windows Win+.): inserts into the focused window when
-- wtype is installed, otherwise copies the emoji and asks for Ctrl+V. QQ
-- ignores synthesized emoji keys, so it gets clipboard + Ctrl+V instead.
handlers.emoji = function()
	local w = hl.get_active_window()
	local app = w and w.class or ""
	local paste = app == "QQ" or app == "qq" or app == "linuxqq" or app == "com.tencent.qq"
	hl.exec_cmd("~/.local/bin/dotctl menu emoji" .. (paste and " --paste" or ""))
end

local function resolve_dsp(path, args)
	local node = hl.dsp
	for part in tostring(path):gmatch("[^%.]+") do
		if type(node) ~= "table" then
			node = nil
			break
		end
		node = node[part]
	end
	if type(node) ~= "function" then
		fail("unknown dispatcher: " .. tostring(path))
	end
	if args == nil then
		return node()
	end
	return node(args)
end

local function build_exec(binding)
	if type(binding.exec) ~= "string" then
		fail("exec must be a string")
	end
	if binding.notify == nil then
		return hl.dsp.exec_cmd(binding.exec)
	end
	local spec = binding.notify
	local send = notify[spec.level]
	if type(send) ~= "function" then
		fail("unknown notify level: " .. tostring(spec.level))
	end
	return function()
		hl.exec_cmd(binding.exec)
		send(spec.title, spec.message)
	end
end

local function build_action(binding)
	local kinds = 0
	for _, field in ipairs({ "exec", "dsp", "handler" }) do
		if binding[field] ~= nil then
			kinds = kinds + 1
		end
	end
	if kinds ~= 1 then
		fail("binding " .. tostring(binding.keys) .. " needs exactly one action")
	end
	if binding.exec ~= nil then
		return build_exec(binding)
	end
	if binding.dsp ~= nil then
		return resolve_dsp(binding.dsp, binding.args)
	end
	local handler = handlers[binding.handler]
	if type(handler) ~= "function" then
		fail("unknown handler: " .. tostring(binding.handler))
	end
	return handler
end

local function register(binding)
	if type(binding) ~= "table" then
		fail("binding must be a table")
	end
	if type(binding.keys) ~= "string" then
		fail("binding is missing keys")
	end
	hl.bind(hypr_keys(binding.keys), build_action(binding), binding.options)
end

local function sorted_keys(table_value)
	local keys = {}
	for key in pairs(table_value) do
		keys[#keys + 1] = key
	end
	table.sort(keys)
	return keys
end

for _, binding in ipairs(config.bindings or {}) do
	register(binding)
end

for _, name in ipairs(sorted_keys(config.submaps or {})) do
	local submap = config.submaps[name]
	if type(submap) ~= "table" or type(submap.bindings) ~= "table" then
		fail("submap " .. tostring(name) .. " is missing bindings")
	end
	hl.define_submap(name, function()
		for _, binding in ipairs(submap.bindings) do
			register(binding)
		end
	end)
end

hl.on("keybinds.submap", function(name)
	if name == "resize" then
		notify.info("Resize", "Mode on")
	elseif name == "" then
		notify.info("Resize", "Mode off")
	end
end)
