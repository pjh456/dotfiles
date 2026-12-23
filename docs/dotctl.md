# dotctl

[← Back to README](../README.md)

The desktop helpers are one Rust binary at `~/.local/bin/dotctl`. Waybar,
the Hyprland keybinds, hypridle and the systemd user units all call it; the
old shell scripts are gone.

`install.sh` installs the pinned `dotctl-v<version>` release from GitHub
(a static x86_64 musl binary), verifies `SHA256SUMS`, and falls back to a
local `cargo build` if the download is unavailable. Use `--no-cli` to leave
the installed binary alone (the installer still needs an existing one or
`DOTCTL_BIN`), or `--cli-from-source` to force a local build.

The hot paths avoid the old process fan-out: `status temp` reads hwmon
directly (~0.5ms instead of ~20ms for `sensors | awk`), `status bt` never
spawns `bluetoothctl` (which can block for minutes when the service is
stopped), and the mpv/power watchers are event-driven instead of polling.

## Manual commands

| Command | What it does |
|---|---|
| `dotctl wallpaper set <image>` | Set the wallpaper from any file (through `hyprpaper`) |
| `dotctl wallpaper unset` | Back to the solid-black wallpaper (keeps hyprpaper alive) |
| `dotctl menu power` | Rofi power menu — also `Super + L`; a second press closes it |
| `dotctl menu clipboard` | Rofi clipboard history with a "copied" notification |
| `dotctl menu emoji [--paste]` | Color emoji picker; `--paste` copies and sends Ctrl+V (used for QQ) |
| `dotctl rofi -show drun` | Toggle any rofi menu: open it, or close it when already open |
| `dotctl mpv [profile]` | Force-sync `mpv.conf.{PRF,BAL,SAV}` → `mpv.conf` now |
| `dotctl reload waybar` | Restart Waybar after editing its config |
| `dotctl on-battery` | Exit 0 only while on battery (hypridle one-liners) |
| `dotctl doctor` | Check hwmon, D-Bus, Hyprland socket and external commands |
| `dotctl guard --once` | Probe Hyprland liveness once; `dotctl guard` runs the log mirror |
| `dotctl install --repo-root ~/dotfiles` | Deploy `etc/` into `$HOME` (normally called by `install.sh`) |
| `dotctl sync [--repo-root DIR] [--home DIR] [--dry-run]` | Install the pinned user-space stack from `packages/bundle.toml`: GitHub releases into `~/.local/bin`, pip packages with `--user`, and zinit |
| `dotctl restore [DIR]` | Undo a deployment (normally called by `install.sh --restore`) |

`sync` is idempotent: it skips a release when `<bin> --version` matches the
pin, verifies a download with the release `SHA256SUMS` (or an asset-side
`<asset>.sha256`) when available, installs pip pins with `--user`, and keeps
zinit at `~/.local/share/zinit/zinit.git`. `--dry-run` prints the planned
actions without downloading or writing files.

## Invoked by the configs

| Command | Invoked by |
|---|---|
| `dotctl status temp` | Waybar temperature module (5s poll) |
| `dotctl status bt`, `dotctl bt toggle` | Waybar Bluetooth module (5s poll + click) |
| `dotctl weather`, `dotctl weather --forecast` | Waybar weather module (30 min poll) / `Super + W` |
| `dotctl osd volume up\|down\|mute`, `dotctl osd brightness up\|down` | Hyprland media keys |
| `dotctl menu clipboard\|emoji\|power\|launcher` | `Super + V`, `Super + .`, `Super + L`, `Super + Space` |
| `dotctl watch mpv` | `mpv-profile-watch.service` (zbus PropertiesChanged) |
| `dotctl watch power` | `power-profile.service` (1s sysfs poll; only acts on AC↔battery transitions) |
| `dotctl guard` | `hyprland-guard.service` (log mirror + hang capture) |

The power-profile watcher, like TLP's automatic switch, only acts when the
power source changes. If you manually switch to `balanced` or `performance`
after unplugging, that choice stays until the next plug/unplug.

## Development

```bash
cargo test --manifest-path dotctl/Cargo.toml
cargo clippy --manifest-path dotctl/Cargo.toml --all-targets -- -D warnings
```

Bump `dotctl/Cargo.toml`, tag `dotctl-vX.Y.Z`, and push the tag. The release
workflow builds a static x86_64-musl binary, verifies the tag/version match,
publishes `SHA256SUMS`, and smoke-tests the asset in an Arch container.
