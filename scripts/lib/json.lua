-- Minimal deterministic JSON encoder shared by the export scripts.

local M = {}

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

local function encode(value, indent)
	local kind = type(value)
	if kind == "string" then
		return json_string(value)
	elseif kind == "number" or kind == "boolean" then
		return tostring(value)
	elseif kind == "table" then
		if type(value.__json_raw) == "string" then
			return (value.__json_raw:gsub("\n", "\n" .. indent))
		end
		if is_array(value) then
			local parts = {}
			for _, item in ipairs(value) do
				parts[#parts + 1] = indent .. "  " .. encode(item, indent .. "  ")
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
			parts[#parts + 1] = indent .. "  " .. json_string(tostring(key)) .. ": " .. encode(value[key], indent .. "  ")
		end
		return "{\n" .. table.concat(parts, ",\n") .. "\n" .. indent .. "}"
	end
	error("cannot encode JSON value of type " .. kind, 0)
end

function M.encode(value)
	return encode(value, "")
end

-- Wrap pre-validated JSON text (for example the waybar config) so it is
-- embedded as a JSON value instead of being escaped as a string.
function M.raw(text)
	return { __json_raw = text }
end

return M
