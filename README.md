# Hyprland Dotfiles

English | [中文文档](docs/README-zh.md)

My personal Arch dotfiles: Hyprland setup with systemd user service
management, plus shell and editor-adjacent configs.

Interactive tutorial: <https://pjh456.github.io/dotfiles/> — an in-browser 3D
keyboard with a flat 2D view toggle and WebGL fallback, live keybind hints,
shortcut cards, Waybar/SwayNC previews and simulated desktop effects. Local
dev notes: [tutorial/README.md](tutorial/README.md).

![screenshot](docs/screenshot.png)

## Quick start

Tested on Arch / CachyOS and Debian (testing).

```bash
git clone https://github.com/pjh456/dotfiles ~/dotfiles
~/dotfiles/install.sh --packages
```

The installer is idempotent — re-running it is safe, and it backs up
existing dotfiles first. Everything it touches, all options, Debian notes
and rollback: [docs/install.md](docs/install.md).

## Architecture

Every session daemon binds to `hyprland-session.target` via `systemd --user`:
services start with the session and are cleaned up when Hyprland exits
(`mpv-profile-watch` runs on `default.target` because it only needs D-Bus).
Bluetooth is on-demand to save battery. Full topology, Wayland-native
policy and restart pitfalls: [docs/architecture.md](docs/architecture.md).

## Keybindings

<!-- Keybindings table is generated from etc/.config/hypr/bindings.lua; edit that file and run `lua5.4 scripts/keybinds.lua --write`. -->
<!-- keybinds:begin -->
| Key                          | Action                                                                                                                            |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `Super + Return`             | Open the foot terminal                                                                                                            |
| `Super + Space`              | Open the Rofi application launcher                                                                                                |
| `Super + .`                  | Color emoji picker (inserts into the focused window; copies to the clipboard when wtype is missing, and pastes with Ctrl+V in QQ) |
| `Super + V`                  | Clipboard history (cliphist + rofi)                                                                                               |
| `Super + W`                  | Weather popup (same 7-day forecast as clicking the top-left Waybar module)                                                        |
| `Super + N`                  | Toggle notification center (swaync)                                                                                               |
| `Super + Q`                  | Close the focused window                                                                                                          |
| `Alt + Tab`                  | Hyprswitch window switcher                                                                                                        |
| `Super + F`                  | Toggle fullscreen for the focused window                                                                                          |
| `Super + Left/Right/Up/Down` | Focus the window in the arrow direction                                                                                           |
| `Super + R`                  | Resize mode (arrow keys resize the focused window)                                                                                |
| `Super + 1-5`                | Switch workspace                                                                                                                  |
| `Super + Shift + 1-5`        | Move window to workspace                                                                                                          |
| `Super + Escape`             | Exit the Hyprland session                                                                                                         |
| `Super + L`                  | Power menu (shutdown/reboot/lock/suspend/logout)                                                                                  |
| `Super + F5`                 | Reload Hyprland + restart Waybar                                                                                                  |
| `Ctrl + Alt + A`             | Screenshot region (hyprshot region + freeze, copies to clipboard)                                                                 |
| `XF86Audio*`                 | Volume up / down / mute OSD popup (swaync)                                                                                        |
| `XF86MonBrightness*`         | Brightness up / down OSD popup (swaync)                                                                                           |
<!-- keybinds:end -->

The Waybar Bluetooth icon is clickable too: click to unblock rfkill, start `bluetooth.service`, power on the adapter, then open `blueman-manager` (if already active it just opens the manager).

## Documentation

| Doc | Contents |
|---|---|
| [docs/install.md](docs/install.md) | What `install.sh` does, all options, Debian notes, day-to-day workflow, rollback |
| [docs/architecture.md](docs/architecture.md) | systemd session topology, Wayland-native policy, on-demand Bluetooth, restart pitfalls |
| [docs/dotctl.md](docs/dotctl.md) | `dotctl` command reference, install channel, development & release |

## File Structure

```
├── install.sh                 # Deploy / restore entrypoint
├── AGENTS.md                  # AI agent guide (deploy runbook + repo rules)
├── scripts/                   # repo tooling (keybinding export/doc generation)
├── tutorial/                  # Vite + React tutorial web app (bun, deployed to Pages)
├── dotctl/                    # Rust CLI (single static-musl binary)
├── docs/                      # install / architecture / dotctl + zh/ Chinese mirror
├── packages/                  # pacman / AUR / apt lists (CI-validated)
├── system/                    # /etc templates (sudoers, udev, TLP) installed by install.sh
├── etc/                       # 1:1 mirror of $HOME (copied into place by install.sh)
│   ├── .bashrc / .bash_profile / .zshenv / .zshrc / .gitconfig
│   └── .config/               # hypr, zsh (modules + abbreviations), fsh, waybar, rofi, swaync, fcitx5, foot, systemd/user, dotctl (weather), ...
└── .github/workflows/         # shellcheck/JSON/keybind/install tests + dotctl CI/release + tutorial Pages
```
