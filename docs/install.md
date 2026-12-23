# Installation

[← Back to README](../README.md)

Tested on Arch / CachyOS and Debian (testing).

```bash
git clone https://github.com/pjh456/dotfiles ~/dotfiles
~/dotfiles/install.sh --packages
```

## What `install.sh` does

By default:

- backs up any existing dotfiles to `~/.dotfiles-backup-<timestamp>/`, then
  uses `dotctl install` to copy everything from `etc/` into `$HOME` as
  regular files (backup, manifest and pruning live in Rust); every deploy
  also trims the backup dirs down to the newest 5;
- installs the pinned `dotctl` release into `~/.local/bin` (checksum-verified;
  `--no-cli` leaves an existing binary alone, `--cli-from-source` forces a
  local build);
- generates bash and zsh completion for `dotctl` (`~/.local/share/dotctl/completion.bash`
  and `completion.zsh`, sourced by `.bashrc`/`.zshrc`); other shells:
  `dotctl completion <shell>`;
- `dotctl sync`, which installs the pinned user-space stack from
  `packages/bundle.toml`: GitHub releases into `~/.local/bin`, pip
  packages with `--user`, and zinit into `~/.local/share/zinit/zinit.git`
  (tarball fallback when git is missing; `--no-sync` skips this step);
  `.zshrc` sources the interactive modules under `~/.config/zsh/`
  (options, plugins, completion, keybindings, tools, aliases, tokens),
  while `~/.zshenv` carries environment variables and fzf defaults so every
  zsh instance sees them; zsh plugins come from GitHub through zinit and
  are pinned to fixed tags or commits, so no distro zsh-plugin packages are
  needed (`zsh-defer` defers the slower fzf, zoxide and thefuck
  initialisers until after the first prompt); the Catppuccin Mocha
  fast-syntax-highlighting overlay lives in `~/.config/fsh/overlay.ini`,
  and zsh-abbr abbreviations are read from
  `~/.config/zsh/abbreviations`;
- enables the session services whose binaries are installed (`systemctl --user`);
- writes the NOPASSWD sudoers rule for on-demand bluetooth (`systemctl`
  start/stop plus `rfkill unblock`) and remembers it, so re-runs don't ask
  for a password (template: `system/bluetooth-ondemand.sudoers`);
- installs a udev rule giving the `video` group write access to
  `/sys/class/backlight/*/brightness` (`system/90-backlight.rules`), so
  `brightnessctl` works without sudo (the user is added to `video` if
  needed; a new login may be required);
- writes `/etc/tlp.d/90-dotfiles-profile.conf` (`system/90-dotfiles-profile.conf`)
  with the full three-tier power
  policy: `PRF` on AC, `BAL` as the manual middle tier, `SAV` on battery
  (governor/EPP/`max_perf`/boost, ASPM, GPU, Wi-Fi and sound power saving),
  using the modern `_ON_PRF`/`_ON_BAL`/`_ON_SAV` keys instead of the legacy
  `_ON_AC`/`_ON_BAT` aliases; the dotctl watcher remains the fallback for
  systems without TLP's PPD interface. `platform_profile` is pinned to
  `balanced`: the Bitland WMI driver only allows the performance profiles with
  a barrel DC jack (USB-C-only machines cannot use them) and the EC ignores
  `low-power`;
- comments out the volume/brightness commands in `/etc/acpi/handler.sh` (only
  if `acpid` is installed), so acpid and Hyprland's media-key binds don't run
  the same key twice.

## Options

| Option | Effect |
|---|---|
| `--packages` | Also install the required packages — official repos via `pacman` (Arch) or `apt` (Debian), AUR via your `yay`/`paru`/`buttercup` if one is present; on Debian the manual-build packages are printed instead. Lists live in [`packages/`](../packages/), validated by CI against the live databases. |
| `--no-<pkg>` | With `--packages`: do not install package `<pkg>`. The name must exist in the detected distro's package lists — unknown names are rejected. |
| `--restore [DIR]` | Undo a deployment: disable/stop the session services, remove the deployed files (tracked in `~/.dotfiles-deployed`), drop generated completions, and restore the backed-up originals from `DIR` (default: newest `~/.dotfiles-backup-*`). The sudoers rule, backlight udev rule, TLP profile and acpid patch are not rolled back. |
| `--prune-backups [N]` | Delete old `~/.dotfiles-backup-*` dirs, keeping the newest `N` (default 5). Deploys prune automatically; use this to clean up without redeploying. |
| `--with-cli` | Install/update `dotctl` (default). Downloads the pinned `dotctl-v<version>` release and verifies `SHA256SUMS`; falls back to `cargo build` if needed. |
| `--cli-from-source` | Build `dotctl` locally instead of downloading the release. |
| `--no-cli` | Do not install/update `dotctl`; use an existing binary or `DOTCTL_BIN` (the installer itself needs one). |
| `--no-sync` | Skip `dotctl sync` (pinned GitHub releases, pip packages, zinit); useful offline and in fake-HOME tests. |
| `--no-systemd` | Skip `daemon-reload` and enabling the session services. |
| `--no-sudo` | Skip the system-level tweaks: the bluetooth sudoers rule, the backlight udev rule, the TLP profile policy and the acpid media-key patch. |
| `-h`, `--help` | Show usage. |

Companion packages are excluded together: `--no-tlp` also excludes
`tlp-pd`.

The script is idempotent — re-running it is safe.

Before the first run, make sure these `pass` entries exist (`.bashrc`/`.zshrc`
read them at shell startup): `snyk/token`, `huggingface/token`. Missing
entries are skipped silently by the zsh config.

## Debian notes

On Debian, `--packages` installs [`packages/debian.txt`](../packages/debian.txt)
via `apt` and prints the packages that need a manual build. Debian stable
(trixie) predates hyprland in main — use testing, or stable with
trixie-backports. Three specifics:

- `tlp` conflicts with `power-profiles-daemon`. The waybar
  `power-profiles-daemon` module (and the `dotctl watch power` service) need the
  `net.hadess.PowerProfiles` D-Bus interface, which tlp 1.10 provides
  built-in — enable it with `TLP_PD_ENABLE=1` in `/etc/tlp.conf`.
- Arch's `fcitx5-gtk` is `fcitx5-frontend-gtk3` / `fcitx5-frontend-gtk4`
  on Debian.
- Debian's `bat` package installs the binary as `batcat`; the installer
  links `~/.local/bin/bat` to it so the shell aliases work unchanged.

### Manual builds (Debian)

No Debian package exists for these; build from source:

| Package                        | Source                                                        |
| ------------------------------ | ------------------------------------------------------------- |
| hyprswitch                     | https://github.com/hyprwm/hyprswitch                          |
| hyprshot                       | https://github.com/Gustash/Hyprshot                            |
| yazi                           | https://github.com/sxyazi/yazi                                |
| fonts-jetbrains-mono-nerd      | https://github.com/nerd-fonts/nerd-fonts (install script)     |
| rofi-emoji                     | https://github.com/Mange/rofi-emoji                           |

Then start Hyprland with `start-hyprland` — see
[architecture.md](architecture.md) for what happens on restarts.

## Day-to-day

The repo's `etc/` is the source of truth; `$HOME` holds regular copies.
Edit files in the repo, then re-run `~/dotfiles/install.sh` to apply —
up-to-date files are left alone, changed ones are re-copied. Edits made
directly in `$HOME` do not reach the repo; copy them back into `etc/`
before committing if you want to keep them.

`dotctl` subcommands and options complete in bash and zsh after the first run
(the generated scripts live in `~/.local/share/dotctl/`; for other shells
run `dotctl completion <shell>` and follow its header).

### Package pins

`dotctl sync` — run by `install.sh` — installs the pinned user-space stack
from [`packages/bundle.toml`](../packages/bundle.toml): `[release.*]`
entries pin GitHub releases into `~/.local/bin`, `[pip]` pins
`pip install --user` versions. To upgrade, edit the `version` in
`bundle.toml` and re-run `install.sh` (or `dotctl sync` directly); see
[dotctl.md](dotctl.md) for the file format and install details.

Where a distro list also carries a bundled tool (`starship`, `fzf`,
`zoxide`, `thefuck`), the distro package stays installed as a fallback;
`~/.local/bin` precedes it on `PATH`, so the pinned version wins.

### Weather location

The Waybar weather module and `Super + W` forecast read
`~/.config/dotctl/weather.toml`; the repo copy is
[`etc/.config/dotctl/weather.toml`](../etc/.config/dotctl/weather.toml).
Edit the repo file and re-run `install.sh` (or edit the deployed file and
copy it back) to change:

- `latitude`, `longitude` — decimal degrees (Open-Meteo needs no API key);
- `place` — label shown in the Waybar tooltip and forecast header;
- `timezone` — IANA timezone name, e.g. `Asia/Shanghai`;
- `ttl_seconds` — how long a fetched forecast stays fresh (default `1500`).

The cache (`${XDG_CACHE_HOME:-$HOME/.cache}/waybar-weather.json`) records
its location/timezone; changing the config invalidates it on the next
poll. `dotctl doctor` prints the config path and whether it is present.

## Rollback

```bash
~/dotfiles/install.sh --restore            # from the newest backup
~/dotfiles/install.sh --restore <dir>      # or a specific ~/.dotfiles-backup-*/
```

Disables and stops the session services, removes the deployed files
(tracked in `~/.dotfiles-deployed`), drops generated completions, and
restores the backed-up originals. Not rolled back: the sudoers rule,
the backlight udev rule, the TLP profile and the acpid patch.

Backup dirs accumulate with every conflicting deploy; each deploy keeps
only the newest 5. To clean up without redeploying:

```bash
~/dotfiles/install.sh --prune-backups   # keep the newest 5
dotctl prune-backups 2                  # or keep the newest 2
```
