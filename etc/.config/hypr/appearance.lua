-- Hyprland look and feel (general + decoration) as pure data so both
-- hyprland.lua and scripts/desktop.lua read the same values.

return {
	general = {
		gaps_in = 6,
		gaps_out = 12,
		border_size = 2,
		layout = "dwindle",
		col = {
			-- Catppuccin Mocha: Blue -> Mauve, 45deg
			active_border = { colors = { "rgba(89b4faee)", "rgba(cba6f7ee)" }, angle = 45 },
			inactive_border = "rgba(45475aaa)",
		},
	},
	decoration = {
		rounding = 12,
		blur = {
			enabled = true,
			size = 6,
			passes = 2,
			new_optimizations = true,
			xray = false,
			noise = 0.0117,
			contrast = 0.9,
			brightness = 0.85,
			vibrancy = 0.1696,
			popups = true,
		},
		shadow = {
			enabled = true,
			range = 18,
			render_power = 3,
			color = "rgba(11111b99)",
			color_inactive = "rgba(11111b55)",
		},
		dim_inactive = true,
		dim_strength = 0.06,
	},
}
