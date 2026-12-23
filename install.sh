#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ETC="$REPO_ROOT/etc"

SERVICES=(
  waybar:waybar
  swaync:swaync
  hyprpaper:hyprpaper
  hypridle:hypridle
  fcitx5-daemon:fcitx5
  power-profile:dotctl
  hyprland-guard:dotctl
  mpv-profile-watch:dotctl
)

# packages that travel together: excluding the first also excludes the rest
PKG_ALIASES=(
  tlp:tlp-pd
)

with_systemd=1
with_sudo=1
with_packages=0
with_restore=0
with_prune=0
with_cli=1
packages_only=0
cli_from_source=0
restore_dir=
prune_keep=
NO_PKGS=()

usage() {
  cat <<EOF
Usage: $(basename "$0") [options]

Deploy dotfiles from etc/ into \$HOME as regular file copies, enable
systemd user services, and set up the on-demand bluetooth sudoers rule.
Idempotent: safe to re-run.

Options:
  --packages          also install required packages (arch derivatives, debian)
  --restore [DIR]     undo a deployment: remove deployed files and restore
                      backed-up originals from DIR (default: newest
                      ~/.dotfiles-backup-*)
  --prune-backups [N] delete old ~/.dotfiles-backup-* dirs, keeping the
                      newest N (default 5; deploys prune automatically)
  --with-cli          install/update the dotctl Rust CLI (default; downloads
                      the pinned release, falls back to a local cargo build)
  --cli-from-source   build dotctl locally instead of downloading the release
  --no-cli            do not install/update dotctl (use an existing binary
                      or DOTCTL_BIN)
  --packages-only     stop after the --packages step (used by CI)
  --no-systemd        skip daemon-reload / service enabling
  --no-sudo           skip the system-level tweaks (bluetooth sudoers rule,
                      acpid media-key patch)
  --no-<pkg>          do not install package <pkg> (requires --packages; the
                      name must exist in the detected distro's package lists)
  -h, --help          show this help
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
    --packages) with_packages=1; shift ;;
    --restore)
      with_restore=1
      shift
      if [ $# -gt 0 ] && [ -d "$1" ]; then restore_dir="$1"; shift; fi
      ;;
    --prune-backups)
      with_prune=1
      shift
      case "${1:-}" in
        '' | *[!0-9]*) ;;
        *) prune_keep="$1"; shift ;;
      esac
      ;;
    --with-cli) with_cli=1; shift ;;
    --cli-from-source) with_cli=1; cli_from_source=1; shift ;;
    --no-cli) with_cli=0; shift ;;
    --packages-only) packages_only=1; shift ;;
    --no-systemd) with_systemd=0; shift ;;
    --no-sudo) with_sudo=0; shift ;;
    --no-*)
      NO_PKGS+=("${1#--no-}")
      shift
      ;;
    -h | --help) usage; exit 0 ;;
    *) echo "error: unknown option: $1" >&2; usage; exit 1 ;;
  esac
done

if [ "${#NO_PKGS[@]}" -gt 0 ] && [ "$with_packages" -eq 0 ]; then
  echo "error: --no-<pkg> filters package installs; use it with --packages" >&2
  exit 1
fi

[ -d "$ETC" ] || { echo "error: $ETC not found (run from a clone of this repo)" >&2; exit 1; }

# --- 0b. optional: install the dotctl CLI ----------------------------------
install_dotctl() {
  local dest="$HOME/.local/bin/dotctl"
  local version tag asset base tmp
  version=$(sed -n 's/^version = "\(.*\)"$/\1/p' "$REPO_ROOT/dotctl/Cargo.toml" | head -1)
  [ -n "$version" ] || { echo "error: cannot read dotctl version from dotctl/Cargo.toml" >&2; return 1; }
  tag="${DOTCTL_TAG:-dotctl-v$version}"
  asset="dotctl-x86_64-unknown-linux-musl.tar.gz"
  base="${DOTCTL_BASE_URL:-https://github.com/pjh456/dotfiles/releases/download/$tag}"

  mkdir -p "$HOME/.local/bin"

  build_from_source() {
    command -v cargo >/dev/null 2>&1 || {
      echo "error: dotctl release unavailable and cargo is not installed" >&2
      echo "       install Rust, or set DOTCTL_BASE_URL to a mirror" >&2
      return 1
    }
    echo "building dotctl from source..."
    if ! cargo build --locked --release --manifest-path "$REPO_ROOT/dotctl/Cargo.toml"; then
      echo "error: cargo build failed" >&2
      return 1
    fi
    install -m0755 "$REPO_ROOT/dotctl/target/release/dotctl" "$dest.new"
  }

  if [ "$cli_from_source" -eq 1 ] || ! command -v curl >/dev/null 2>&1; then
    build_from_source || return 1
  elif [ "$(uname -m)" != "x86_64" ]; then
    echo "note: no prebuilt dotctl for $(uname -m); building from source"
    build_from_source || return 1
  else
    tmp=$(mktemp -d)
    if curl -fsSL "$base/$asset" -o "$tmp/$asset" 2>/dev/null &&
      curl -fsSL "$base/SHA256SUMS" -o "$tmp/SHA256SUMS" 2>/dev/null; then
      if ! (cd "$tmp" && grep -F "  $asset" SHA256SUMS | sha256sum -c - >/dev/null); then
        rm -rf "$tmp"
        echo "error: dotctl checksum verification failed" >&2
        return 1
      fi
      tar -xzf "$tmp/$asset" -C "$tmp"
      install -m0755 "$tmp/dotctl" "$dest.new"
      rm -rf "$tmp"
    else
      rm -rf "$tmp"
      echo "note: dotctl release $tag not available; building from source"
      build_from_source || return 1
    fi
  fi

  mv "$dest.new" "$dest"
  printf '%s\n' "$tag" > "$HOME/.dotfiles-cli-version"
  echo "installed $dest ($("$dest" --version 2>/dev/null || echo unknown))"
}

ensure_dotctl() {
  if [ -n "${DOTCTL_BIN:-}" ]; then
    [ -x "$DOTCTL_BIN" ] || {
      echo "error: DOTCTL_BIN is not executable: $DOTCTL_BIN" >&2
      exit 1
    }
    DOTCTL="$DOTCTL_BIN"
  elif [ "$with_cli" -eq 1 ]; then
    install_dotctl
    DOTCTL="$HOME/.local/bin/dotctl"
  elif [ -x "$HOME/.local/bin/dotctl" ]; then
    DOTCTL="$HOME/.local/bin/dotctl"
  else
    echo "error: dotctl is not installed; run without --no-cli or set DOTCTL_BIN" >&2
    exit 1
  fi
}

ensure_dotctl_available() {
  if [ -n "${DOTCTL_BIN:-}" ] && [ -x "$DOTCTL_BIN" ]; then
    DOTCTL="$DOTCTL_BIN"
  elif [ -x "$HOME/.local/bin/dotctl" ]; then
    DOTCTL="$HOME/.local/bin/dotctl"
  else
    ensure_dotctl
  fi
}

# --- R. restore: undo a previous deployment --------------------------------
if [ "$with_restore" -eq 1 ]; then
  ensure_dotctl_available

  if [ "$with_systemd" -eq 1 ] && command -v systemctl >/dev/null 2>&1; then
    for unit in power-profile hyprland-guard mpv-profile-watch; do
      if systemctl --user disable --now "$unit.service" >/dev/null 2>&1; then
        echo "disabled $unit.service"
      fi
    done
  fi

  if [ -n "$restore_dir" ]; then
    "$DOTCTL" restore "$restore_dir"
  else
    "$DOTCTL" restore
  fi

  # drop the generated bash completion (regenerated on the next deploy)
  rm -f "$HOME/.local/share/dotctl/completion.bash"
  rmdir "$HOME/.local/share/dotctl" 2>/dev/null || true

  echo "note: the sudoers rule and the acpid media-key patch are not rolled back"
  exit 0
fi

# --- P. prune: delete old backup dirs ---------------------------------------
if [ "$with_prune" -eq 1 ]; then
  ensure_dotctl_available

  if [ -n "$prune_keep" ]; then
    "$DOTCTL" prune-backups "$prune_keep"
  else
    "$DOTCTL" prune-backups
  fi
  exit 0
fi

# --- 0. optional: install required packages --------------------------------
if [ "$with_packages" -eq 1 ]; then
  . /etc/os-release

  distro_family=unknown
  case " ${ID:-} ${ID_LIKE:-} " in
    *" arch "* | *" cachyos "*) distro_family=arch ;;
    *" debian "*) distro_family=debian ;;
  esac

  SEEN_PKGS=()

  aliased_out() {
    local pair main extra n
    for pair in "${PKG_ALIASES[@]}"; do
      main="${pair%%:*}"
      extra="${pair##*:}"
      [ "$extra" = "$1" ] || continue
      for n in "${NO_PKGS[@]}"; do
        [ "$n" = "$main" ] && return 0
      done
    done
    return 1
  }

  load_list() {
    local file="$REPO_ROOT/$1"
    local -n _pkgs="$2"
    local p n skip
    [ -f "$file" ] || { echo "error: missing $file" >&2; exit 1; }
    _pkgs=()
    while IFS= read -r p; do
      [ -n "$p" ] || continue
      SEEN_PKGS+=("$p")
      skip=0
      for n in "${NO_PKGS[@]}"; do
        if [ "$p" = "$n" ]; then
          skip=1
          break
        fi
      done
      if [ "$skip" -eq 0 ] && aliased_out "$p"; then
        skip=1
      fi
      if [ "$skip" -eq 0 ]; then
        _pkgs+=("$p")
      fi
    done < <(grep -vE '^[[:space:]]*(#|$)' "$file")
  }

  check_no_pkgs() {
    local n p hit
    for n in "${NO_PKGS[@]}"; do
      hit=0
      for p in "${SEEN_PKGS[@]}"; do
        if [ "$p" = "$n" ]; then
          hit=1
          break
        fi
      done
      if [ "$hit" -eq 0 ]; then
        echo "error: --no-$n: '$n' is not in the $ID package lists" >&2
        echo "available: ${SEEN_PKGS[*]}" >&2
        exit 1
      fi
      case "$n" in
        tlp)
          echo "note: without tlp the power-profile service cannot set a profile and the mpv profile stays 'balanced'"
          ;;
        lm_sensors)
          echo "note: without lm_sensors the sensors(1) command is missing; dotctl status temp still reads hwmon"
          ;;
        pass)
          echo "note: without pass, SNYK_TOKEN/HF_TOKEN stay unset and the hyprlock password prompt has no source"
          ;;
        blueman)
          echo "note: without blueman, clicking the waybar bluetooth icon toggles the service but no manager GUI opens"
          ;;
      esac
    done
  }

  SUDO=
  [ "$(id -u)" -ne 0 ] && command -v sudo >/dev/null 2>&1 && SUDO=sudo

  case "$distro_family" in
    arch)
      load_list packages/arch-official.txt PKGS_OFFICIAL
      load_list packages/arch-aur.txt PKGS_AUR
      check_no_pkgs

      echo "installing official packages (pacman)..."
      $SUDO pacman -S --needed --noconfirm "${PKGS_OFFICIAL[@]}"

      helper=
      for h in yay paru buttercup; do
        command -v "$h" >/dev/null 2>&1 && helper=$h && break
      done
      if [ -n "$helper" ]; then
        echo "installing AUR packages ($helper)..."
        # AUR helpers refuse to run as root (they escalate via sudo
        # internally), so invoke them bare as the user owning the checkout.
        if [ "$(id -u)" -eq 0 ]; then
          if [ -n "${SUDO_USER:-}" ]; then
            sudo -u "$SUDO_USER" -H "$helper" -S --needed --noconfirm "${PKGS_AUR[@]}"
          else
            echo "warning: refusing to run $helper as root; run --packages as a normal user" >&2
          fi
        else
          "$helper" -S --needed --noconfirm "${PKGS_AUR[@]}"
        fi
      else
        echo "note: no AUR helper (yay/paru/buttercup) found, skipped: ${PKGS_AUR[*]}"
        echo "      install manually: yay -S ${PKGS_AUR[*]}"
      fi
      ;;
    debian)
      load_list packages/debian.txt PKGS_OFFICIAL
      load_list packages/debian-manual.txt PKGS_MANUAL
      check_no_pkgs

      echo "installing packages (apt, Debian)..."
      DEBIAN_FRONTEND=noninteractive $SUDO apt-get update -qq
      DEBIAN_FRONTEND=noninteractive $SUDO apt-get install --yes --no-install-recommends "${PKGS_OFFICIAL[@]}"

      # Debian names the bat binary batcat (to avoid conflicting with bacula's
      # bat); expose it as bat so the shell aliases work unchanged.
      if command -v batcat >/dev/null 2>&1 && ! command -v bat >/dev/null 2>&1; then
        mkdir -p "$HOME/.local/bin"
        ln -sf "$(command -v batcat)" "$HOME/.local/bin/bat"
        echo "linked ~/.local/bin/bat -> $(command -v batcat)"
      fi

      if [ "${#PKGS_MANUAL[@]}" -gt 0 ]; then
        echo "note: no Debian packages for: ${PKGS_MANUAL[*]}"
        echo "      build from source (see docs/install.md 'Manual builds')"
      fi
      ;;
    *)
      echo "error: --packages supports arch (and derivatives) and debian (detected: ${ID:-unknown})" >&2
      exit 1
      ;;
  esac
fi

if [ "$packages_only" -eq 1 ]; then
  echo "package installation complete (--packages-only)"
  exit 0
fi

# --- 1. deploy etc/ into $HOME ---------------------------------------------
ensure_dotctl
"$DOTCTL" install --repo-root "$REPO_ROOT"

# --- 1b. shell completion for dotctl ----------------------------------------
# .bashrc/.zshrc source these files when present; regenerated on every run
# so they always match the deployed binary.
mkdir -p "$HOME/.local/share/dotctl"
for shell in bash zsh; do
  "$DOTCTL" completion "$shell" > "$HOME/.local/share/dotctl/completion.$shell.new"
  mv "$HOME/.local/share/dotctl/completion.$shell.new" "$HOME/.local/share/dotctl/completion.$shell"
done

# --- 1c. pinned user stack via dotctl sync ----------------------------------
# zinit, the pinned GitHub releases and the pip packages all belong to
# `dotctl sync`; re-resolve so --no-cli without any binary degrades to a
# note instead of an error.
DOTCTL=""
ensure_dotctl_available
if [ -n "$DOTCTL" ]; then
  "$DOTCTL" sync --repo-root "$REPO_ROOT"
else
  echo "note: dotctl unavailable; skipped zinit/release/pip sync"
fi

# --- 2. systemd user services ---------------------------------------------
if [ "$with_systemd" -eq 1 ] && command -v systemctl >/dev/null 2>&1; then
  if systemctl --user daemon-reload 2>/dev/null; then
    for s in "${SERVICES[@]}"; do
      unit="${s%%:*}"
      bin="${s##*:}"
      if ! command -v "$bin" >/dev/null 2>&1 && [ ! -x "$HOME/.local/bin/$bin" ]; then
        echo "skipped $unit.service ($bin not installed)"
        continue
      fi
      if systemctl --user enable "$unit".service 2>/dev/null; then
        echo "enabled $unit.service"
      else
        echo "skipped $unit.service (unit missing?)"
      fi
    done
  else
    echo "warning: no systemd user bus, skipped service enabling"
  fi
fi

# --- 3. on-demand bluetooth sudoers rule ------------------------------------
# /etc/sudoers.d is root-only, so an unprivileged [ -e ] never sees the rule
# and the old check re-installed it (asking for a password) on every run.
# Ask sudo with -n instead: it answers only while credentials are cached.
# Without cached credentials, trust the marker dropped after a successful
# install, so a plain re-run stays password-free.
if [ "$with_sudo" -eq 1 ]; then
  rule="/etc/sudoers.d/bluetooth-ondemand"
  marker="$HOME/.dotfiles-sudoers-bluetooth"
  line="$USER ALL=(ALL) NOPASSWD: /usr/bin/systemctl start bluetooth.service, /usr/bin/systemctl stop bluetooth.service, /usr/bin/rfkill unblock bluetooth"
  rule_state=unknown
  if sudo -n true 2>/dev/null; then
    if sudo -n test -e "$rule"; then
      rule_state=present
    else
      rule_state=missing
    fi
  elif [ -e "$marker" ]; then
    rule_state=assumed
  fi

  case "$rule_state" in
    present)
      if sudo -n grep -qF '/usr/bin/rfkill unblock bluetooth' "$rule" 2>/dev/null; then
        printf 'verified %s\n' "$(date -Is)" >"$marker"
        echo "sudoers rule present: $rule"
      elif echo "$line" | sudo -n tee "$rule" >/dev/null; then
        sudo -n chmod 440 "$rule"
        sudo -n visudo -c -f "$rule" >/dev/null
        printf 'updated %s\n' "$(date -Is)" >"$marker"
        echo "updated sudoers rule (added rfkill unblock): $rule"
      else
        echo "warning: sudoers rule is missing rfkill access; run 'sudo -v' and re-run install.sh" >&2
      fi
      ;;
    assumed)
      echo "sudoers rule assumed present: $rule (run 'sudo -v' first to verify)"
      ;;
    *)
      if command -v sudo >/dev/null 2>&1; then
        if echo "$line" | sudo tee "$rule" >/dev/null; then
          sudo chmod 440 "$rule"
          sudo visudo -c -f "$rule" >/dev/null
          printf 'installed %s\n' "$(date -Is)" >"$marker"
          echo "installed sudoers rule: $rule"
        else
          echo "warning: could not install sudoers rule (sudo failed?)" >&2
        fi
      else
        echo "note: sudo not available, skipped sudoers rule"
      fi
      ;;
  esac
fi

# --- 3b. backlight permissions ---------------------------------------------
# The kernel exposes brightness as root:root 0644. A udev rule gives the
# video group write access so brightnessctl works without sudo; the user is
# added to video as well (a new login may be needed on other machines).
if [ "$with_sudo" -eq 1 ]; then
  bl_rule=/etc/udev/rules.d/90-backlight.rules
  bl_rules=$(cat <<'EOF'
ACTION=="add", SUBSYSTEM=="backlight", RUN+="/bin/chgrp video /sys/class/backlight/%k/brightness", RUN+="/bin/chmod g+w /sys/class/backlight/%k/brightness"
ACTION=="change", SUBSYSTEM=="backlight", RUN+="/bin/chgrp video /sys/class/backlight/%k/brightness", RUN+="/bin/chmod g+w /sys/class/backlight/%k/brightness"
EOF
)
  if sudo -n true 2>/dev/null || sudo -v; then
    current="$(sudo -n cat "$bl_rule" 2>/dev/null || true)"
    if [ "$current" != "$bl_rules" ]; then
      if printf '%s\n' "$bl_rules" | sudo -n tee "$bl_rule" >/dev/null; then
        echo "installed backlight udev rule: $bl_rule"
      else
        echo "warning: could not write $bl_rule" >&2
      fi
    else
      echo "backlight udev rule present: $bl_rule"
    fi

    if ! id -nG "$USER" | tr ' ' '\n' | grep -qx video; then
      if sudo -n usermod -aG video "$USER"; then
        echo "added $USER to the video group (log out and back in to apply)"
      else
        echo "warning: could not add $USER to the video group" >&2
      fi
    fi

    sudo -n udevadm trigger --subsystem-match=backlight --action=change 2>/dev/null || true
  else
    echo "note: run 'sudo -v' first to install the backlight udev rule" >&2
  fi
fi

# --- 3c. TLP profile policy -------------------------------------------------
# Pin the three power tiers here instead of /etc/tlp.conf: TLP auto-selects
# PRF on AC and SAV on battery, BAL is the manual middle tier. Use the modern
# _ON_PRF/_ON_BAL/_ON_SAV keys; _ON_AC/_ON_BAT are legacy aliases that TLP
# translates with a warning. platform_profile stays "balanced": on the
# RedmiBook the bitland-mifs-wmi driver only allows the performance profiles
# with a barrel DC jack (this machine is USB-C only) and the EC ignores
# low-power, so it is not usable as a tier lever.
if [ "$with_sudo" -eq 1 ] && command -v tlp-stat >/dev/null 2>&1 && [ -d /etc/tlp.d ]; then
  tlp_rule=/etc/tlp.d/90-dotfiles-profile.conf
  tlp_conf=$(cat <<'EOF'
TLP_AUTO_SWITCH=1
TLP_PROFILE_AC=PRF
TLP_PROFILE_BAT=SAV

# Keep the EC profile at balanced; see the comment in install.sh.
PLATFORM_PROFILE_ON_PRF=balanced
PLATFORM_PROFILE_ON_BAL=balanced
PLATFORM_PROFILE_ON_SAV=balanced

# PRF: on AC
CPU_SCALING_GOVERNOR_ON_PRF=performance
CPU_ENERGY_PERF_POLICY_ON_PRF=performance
CPU_MIN_PERF_ON_PRF=20
CPU_MAX_PERF_ON_PRF=100
CPU_BOOST_ON_PRF=1
CPU_HWP_DYN_BOOST_ON_PRF=1
WIFI_PWR_ON_PRF=off
SOUND_POWER_SAVE_ON_PRF=0

# BAL: manual middle tier
CPU_SCALING_GOVERNOR_ON_BAL=powersave
CPU_ENERGY_PERF_POLICY_ON_BAL=power
CPU_MAX_PERF_ON_BAL=60
CPU_BOOST_ON_BAL=0
CPU_HWP_DYN_BOOST_ON_BAL=0
SATA_LINKPWR_ON_BAL=min_power
PCIE_ASPM_ON_BAL=powersupersave
INTEL_GPU_POWER_PROFILE_ON_BAL=power_saving
WIFI_PWR_ON_BAL=on
SOUND_POWER_SAVE_ON_BAL=10

# SAV: on battery
CPU_SCALING_GOVERNOR_ON_SAV=powersave
CPU_ENERGY_PERF_POLICY_ON_SAV=power
CPU_MAX_PERF_ON_SAV=40
CPU_BOOST_ON_SAV=0
CPU_HWP_DYN_BOOST_ON_SAV=0
SATA_LINKPWR_ON_SAV=min_power
PCIE_ASPM_ON_SAV=powersupersave
INTEL_GPU_POWER_PROFILE_ON_SAV=power_saving
WIFI_PWR_ON_SAV=on
SOUND_POWER_SAVE_ON_SAV=30
EOF
)
  if sudo -n true 2>/dev/null || sudo -v; then
    current="$(sudo -n cat "$tlp_rule" 2>/dev/null || true)"
    if [ "$current" != "$tlp_conf" ]; then
      if printf '%s\n' "$tlp_conf" | sudo -n tee "$tlp_rule" >/dev/null; then
        echo "installed TLP profile policy: $tlp_rule"
        sudo -n tlp start >/dev/null 2>&1 || true
      else
        echo "warning: could not write $tlp_rule" >&2
      fi
    else
      echo "TLP profile policy present: $tlp_rule"
    fi
  else
    echo "note: run 'sudo -v' first to install the TLP profile policy" >&2
  fi
fi

# --- 4. keep acpid off the media keys ---------------------------------------
# Hyprland (keys.lua -> dotctl osd) owns volume/brightness. acpid's input layer
# still turns the same keycodes into button/mute, button/volumeup, ... and
# runs wpctl/brightnessctl a second time, so mute cancels itself out and
# volume/brightness step twice. Comment the command lines out and keep the
# logger lines, so `journalctl -g 'ACPI:'` still shows what arrives.
acpi_handler="${ACPI_HANDLER:-/etc/acpi/handler.sh}"
if [ "$with_sudo" -eq 1 ] && [ -f "$acpi_handler" ]; then
  acpi_patched="$(mktemp)"
  awk '
    /^[[:space:]]*#/ { print; next }
    {
      cmd = $0
      sub(/^[[:space:]]*/, "", cmd)
      if (cmd == "/usr/local/bin/volume-mute" ||
          cmd ~ /^\/usr\/local\/bin\/volume-control 1%[+-]$/ ||
          cmd ~ /^\/usr\/bin\/brightnessctl set [+]?1%-?$/) {
        match($0, /^[[:space:]]*/)
        printf "%s# %s   # disabled: Hyprland keys.lua/dotctl osd owns this key\n", substr($0, 1, RLENGTH), cmd
        next
      }
      print
    }
  ' "$acpi_handler" >"$acpi_patched"

  if cmp -s "$acpi_handler" "$acpi_patched"; then
    echo "acpid already leaves the media keys alone: $acpi_handler"
  elif ! bash -n "$acpi_patched"; then
    echo "warning: patched $acpi_handler would not parse; left untouched" >&2
  else
    acpi_sudo=()
    [ "$(id -u)" -ne 0 ] && [ ! -w "$acpi_handler" ] && acpi_sudo=(sudo)
    acpi_backup="$acpi_handler.bak-$(date +%Y%m%d-%H%M%S)"
    if "${acpi_sudo[@]}" cp -a "$acpi_handler" "$acpi_backup" &&
      "${acpi_sudo[@]}" cp "$acpi_patched" "$acpi_handler"; then
      echo "acpid no longer acts on the media keys (backup: $acpi_backup)"
    else
      echo "warning: could not patch $acpi_handler (media keys may act twice)" >&2
    fi
  fi
  rm -f "$acpi_patched"
fi

echo "done. open a new shell (or: source ~/.bashrc / ~/.zshrc)"
