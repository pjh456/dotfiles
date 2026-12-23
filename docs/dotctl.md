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
stopped), the mpv watcher is event-driven over D-Bus, and the power
watcher reads three sysfs files once a second (acting only on AC/battery
transitions).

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
| `dotctl sync [--repo-root DIR] [--home DIR] [--dry-run]` | Install the pinned user-space stack from `packages/bundle.toml`: GitHub releases into `~/.local/bin`, pip packages with `--user`, and pinned zinit |
| `dotctl restore [DIR]` | Undo a deployment (normally called by `install.sh --restore`) |

`sync` is idempotent: it skips a release when `<bin> --version` matches the
pin, verifies a download with the release `SHA256SUMS` (or an asset-side
`<asset>.sha256`) when available, installs pip pins with `--user`, and keeps
zinit at `~/.local/share/zinit/zinit.git` (an existing `zinit.zsh` checkout is
left alone). `--dry-run` prints the planned actions without downloading or
writing files.

## Package pins

`packages/bundle.toml` is the single source of truth for the user-space
stack. Each `[release.<name>]` entry pins a GitHub release with four keys:
`repo` (`owner/name`), `version` (upstream tag without the leading `v`),
`asset` (asset-name template — `{version}` expands to the pin, `{arch}` to
the arch string that asset uses, e.g. `x86_64` or `amd64`), and `bin` (the
file installed into `~/.local/bin`). `[pip]` pins `pip install --user`
versions; `[zinit]` pins the zinit repo and tag (`v<version>`) used for
fresh installs. To upgrade a pin, change its `version` and re-run
`dotctl sync` (or `install.sh`, which calls it).

pip pins are retried once with `--break-system-packages` on PEP 668
externally-managed systems (Debian and friends). A freshly installed
tealdeer (`tldr`) runs `tealdeer --update` once; a failure there only warns.
Where a distro list also carries a bundled tool (`starship`, `fzf`,
`zoxide`, `thefuck`), the distro package stays installed as a fallback —
`~/.local/bin` precedes it on `PATH`, so the pinned version wins.

## Weather config

`dotctl weather` and `dotctl weather --forecast` read
`${XDG_CONFIG_HOME:-$HOME/.config}/dotctl/weather.toml` (repo template:
`etc/.config/dotctl/weather.toml`). Required fields are `latitude` and
`longitude` (decimal degrees), `place` (display label), and `timezone`
(IANA name, e.g. `Asia/Shanghai`); `ttl_seconds` is optional and defaults
to `1500`. Open-Meteo needs no API key. Invalid or missing config makes
weather report `天气配置缺失或无效` instead of falling back to a hardcoded
location; `dotctl doctor` shows the config path. The forecast cache at
`${XDG_CACHE_HOME:-$HOME/.cache}/waybar-weather.json` stores the location
and timezone and is refreshed after a config change.

## Invoked by the configs

| Command | Invoked by |
|---|---|
| `dotctl status temp` | Waybar temperature module (5s poll) |
| `dotctl status bt`, `dotctl bt toggle` | Waybar Bluetooth module (5s poll + click) |
| `dotctl weather`, `dotctl weather --forecast` | Waybar weather module (30 min poll) / `Super + W` |
| `dotctl osd volume up\|down\|mute`, `dotctl osd brightness up\|down` | Hyprland media keys |
| `dotctl menu clipboard\|emoji\|power` | `Super + V`, `Super + .`, `Super + L` |
| `dotctl rofi -show drun` | `Super + Space`, Waybar bottom-left Menu |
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
