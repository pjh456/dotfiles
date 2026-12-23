# AGENTS.md

Hyprland dotfiles for Arch/CachyOS and Debian, deployed by `install.sh`
(plain file copies from `etc/` into `$HOME`) with helpers in a single Rust
binary `dotctl`. Human docs: `README.md` (English) and `docs/README-zh.md`
(Chinese), split into `docs/install.md`, `docs/architecture.md`,
`docs/dotctl.md` (+ `docs/zh/` mirrors).

## Golden rules

- `etc/` is the source of truth; `$HOME` holds regular copies. Edit repo
  files, then re-run `./install.sh` to apply. Edits made directly in `$HOME`
  are not tracked — copy them back into `etc/` before committing.
- `install.sh` is idempotent: re-running is always safe and required after
  config changes.
- Never hand-edit generated state: `~/.dotfiles-backup-*`, the
  `~/.dotfiles-deployed` manifest, generated shell completions.

## Deploying on a new machine (agent runbook)

1. Detect the distro. Arch/CachyOS is the primary target; Debian needs
   `testing` (or stable + trixie-backports) — hyprland is not in trixie main.
2. Before the first run, ensure the `pass` entries `snyk/token` and
   `huggingface/token` exist (`.bashrc`/`.zshrc` read them at shell startup):
   `pass insert snyk/token` etc. Skip silently if `pass` is not wanted.
3. Run:
   ```bash
   git clone https://github.com/pjh456/dotfiles ~/dotfiles
   ~/dotfiles/install.sh --packages
   ```
   It backs up conflicting dotfiles, deploys `etc/`, installs the pinned
   `dotctl` release, enables session services, and writes system tweaks
   (sudoers bluetooth rule, backlight udev rule, TLP profile, acpid
   media-key dedup) — expect sudo prompts. Useful flags: `--no-sudo` to skip
   system tweaks, `--no-<pkg>` to drop a package (companion packages drop
   together, e.g. `--no-tlp` also drops `tlp-pd`), `--no-cli` + `DOTCTL_BIN`
   to reuse a local build, `--no-sync` to skip the pinned user stack.
4. Debian specifics: set `TLP_PD_ENABLE=1` in `/etc/tlp.conf` (tlp provides
   the `net.hadess.PowerProfiles` D-Bus interface the waybar module and
   `dotctl watch power` need); `fcitx5-gtk` is
   `fcitx5-frontend-gtk{3,4}`; build the printed manual-build packages from
   source.
5. Verify: `dotctl doctor` (hwmon, D-Bus, Hyprland socket, external
   commands) and `systemctl --user --failed`.
6. If there is no display manager, start the session with `start-hyprland`.
   Every start restarts `hyprland-session.target`, so daemons re-attach;
   after a crash-restart a stale `active` service (fcitx5 especially) can
   mean a dead connection — a full restart, not `--now` on inactive units.

## Making changes

- Keybindings: `etc/.config/hypr/bindings.lua` is the single source of
  truth (pure data); `keys.lua` loads it and owns runtime handlers. Apply
  = re-run `install.sh`, reload with `Super + F5`. Regenerate the README
  tables with `lua5.4 scripts/keybinds.lua --write`; CI runs `--check`.
- Hyprland: `etc/.config/hypr/hyprland.lua` (+ `keys`/`anim`/`notify`
  modules); apply = re-run `install.sh`, reload with `Super + F5`.
  Look and feel (general/decoration) lives in
  `etc/.config/hypr/appearance.lua` as pure data.
- Tutorial export: `lua5.4 scripts/desktop.lua --json [FILE]` emits the
  desktop bundle (keybindings, appearance, waybar and swaync data/styles).
- Waybar: `etc/.config/waybar/config` (JSON, no extension) — apply with
  `dotctl reload waybar`. Swaync: `etc/.config/swaync/config.json`.
- Weather location/label/timezone/TTL: `etc/.config/dotctl/weather.toml`
  (deployed to `~/.config/dotctl/weather.toml`) — apply = re-run `install.sh`.
- New session daemon: add a unit under `etc/.config/systemd/user/` bound to
  `hyprland-session.target` (`BindsTo=`/`PartOf=`; don't commit
  `*.wants/`), and add it to the `SERVICES` array in `install.sh` so it is
  enabled only when its binary is installed.
- Packages: lists live in `packages/` (`arch-official`, `arch-aur`,
  `debian`, `debian-manual`); CI validates them against live databases.
  User-space pins live in `packages/bundle.toml`, applied by `dotctl sync`
  (including the zinit tag).
- System tweaks (sudoers, backlight udev, TLP profile): `/etc` templates
  live in `system/`; `install.sh --no-sudo` skips installing them.
- Shell: `etc/.bashrc` and `etc/.zshrc` (plus `etc/.zshenv` for
  environment variables); interactive zsh modules live in
  `etc/.config/zsh/*.zsh`, zsh-abbr abbreviations in
  `etc/.config/zsh/abbreviations`, and the fast-syntax-highlighting
  overlay in `etc/.config/fsh/overlay.ini`. zsh loads its whole plugin stack
  from GitHub via zinit (dotctl sync clones zinit), with plugin revisions
  pinned via `zinit ice ver'...'`; starship prompt; apply = re-run
  `install.sh`.
- New GUI app: follow the Wayland-native policy (see
  `docs/architecture.md`) — `QT_QPA_PLATFORM`, `GDK_BACKEND=wayland`,
  `MOZ_ENABLE_WAYLAND=1`, `ELECTRON_OZONE_PLATFORM_HINT=auto`; XWayland only
  for Steam/Proton/Wine/some SDL games.

## dotctl (Rust, `dotctl/`)

All desktop helper logic lives here; keybinds, waybar, hypridle and the
systemd units call it. Before committing:

```bash
cargo fmt --manifest-path dotctl/Cargo.toml -- --check
cargo clippy --manifest-path dotctl/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path dotctl/Cargo.toml --locked
```

Release: bump the version in `dotctl/Cargo.toml`, tag `dotctl-vX.Y.Z`, push.
The workflow builds a static x86_64-musl binary, publishes `SHA256SUMS`, and
smoke-tests it; `install.sh` pins that version.

## What CI checks (don't let it catch you)

- `shellcheck -S warning` on `install.sh` and `etc/.config/hypr/scripts/init.sh`
- JSON validity of waybar config and swaync config
- Real installs in `archlinux:latest` and `debian:testing` containers:
  package lists must install cleanly; unknown `--no-<pkg>` names must be
  rejected
- Fake-HOME dry run: backup, idempotency (no second backup dir), backup
  pruning to 5, `--restore` semantics, completion generation
- dotctl: fmt / clippy `-D warnings` / test / musl build

## House rules

- Bluetooth is on-demand (rfkill + sudoers rule); no `blueman-applet`.
- TLP three-tier policy `PRF`/`BAL`/`SAV`; `platform_profile` is pinned to
  `balanced` on purpose (Bitland WMI driver quirk) — don't "fix" it.
- The acpid patch deduplicates media keys against Hyprland binds — keep it.
- Behavior changes must update both `docs/*.md` and `docs/zh/*.md`.
- Commit style: `area: short description`, Chinese or English.
