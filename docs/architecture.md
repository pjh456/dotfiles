# Architecture

[← Back to README](../README.md)

## Session services

Services are managed via `systemd --user`:

- `hyprland-session.target` — session lifecycle target
- `hyprland.lua` runs `~/.config/hypr/scripts/init.sh` on startup (via the `hyprland.start` event)
- `init.sh` imports Wayland env vars into systemd, then starts `hyprland-session.target`
- All daemons (`waybar`, `swaync`, `hyprpaper`, `hypridle`, `fcitx5-daemon`, `power-profile`, `hyprland-guard`) bind to this target via `BindsTo=` / `PartOf=`. `mpv-profile-watch` runs on `default.target` because it only needs D-Bus.

Bluetooth is **on-demand** to save battery: `bluetooth.service` and the radio are off when idle. The waybar Bluetooth module (`dotctl status bt`) shows the current state, and clicking it unblocks rfkill, starts `bluetooth.service` (via the passwordless sudoers rule that `install.sh` sets up), powers the adapter on, and opens `blueman-manager`. The tray applet (`blueman-applet`) is not used.

This means when Hyprland exits, all services are cleaned up automatically.

## Wayland-native policy

Everything that can run on Wayland does, so dialogs and popups are sized and
positioned by the compositor instead of XWayland:

- Qt: `QT_QPA_PLATFORM=wayland;xcb`
- GTK3: `GDK_BACKEND=wayland` (Thunar, pavucontrol, zathura, portal dialogs);
  also imported into the systemd/D-Bus activation environment by `init.sh`
- Firefox: `MOZ_ENABLE_WAYLAND=1`; Chromium: `chrome-flags.conf`;
  QQ: `qq-flags.conf` + `linuxqq-wayland-fix-git` (see below);
  other Electron apps: `ELECTRON_OZONE_PLATFORM_HINT=auto`
- Steam/Proton, Wine and a few SDL games intentionally stay on XWayland.

QQ's own copy/paste code still talks to the X11 clipboard even when its window
is native Wayland. `linuxqq-wayland-fix-git` (AUR) intercepts those calls and
republishes the data on the Wayland clipboard; launch QQ through
`linuxqq-wayland-fix`, or run `linuxqq-wayland-fix install` once to make the
regular "QQ" desktop entry use it.

## Starting Hyprland

```bash
start-hyprland
```

Every start restarts `hyprland-session.target`, so the daemons re-attach to the new compositor's Wayland socket. After a crash-and-restart a service can still look `active` while its connection is already dead — `fcitx5` in particular then loses the input method silently, so starting only the inactive units is not enough. `init.sh` also exits early when the Hyprland instance that launched it is already gone (a fast restart can leave it orphaned).
