use std::path::PathBuf;

use clap::{Parser, Subcommand};

#[derive(Debug, Parser)]
#[command(
    name = "dotctl",
    version,
    about = "Desktop control helpers for my Hyprland dotfiles",
    disable_help_subcommand = true
)]
pub struct Cli {
    #[command(subcommand)]
    pub command: Command,
}

#[derive(Debug, Subcommand)]
pub enum Command {
    /// Print a Waybar-compatible JSON status line
    Status {
        #[command(subcommand)]
        kind: StatusKind,
    },

    /// Bluetooth status and on-demand toggle
    Bt {
        #[command(subcommand)]
        action: BtAction,
    },

    /// Volume and brightness with a swaync OSD
    Osd {
        #[command(subcommand)]
        target: OsdTarget,
    },

    /// Wallpaper helpers used by hyprpaper and hyprlock
    Wallpaper {
        #[command(subcommand)]
        action: WallpaperAction,
    },

    /// Exit 0 when on battery, 1 when AC is connected
    OnBattery,

    /// Restart a desktop component
    Reload {
        #[command(subcommand)]
        target: ReloadTarget,
    },

    /// Toggle a rofi menu (closes it when already open)
    Rofi {
        #[arg(trailing_var_arg = true, allow_hyphen_values = true)]
        args: Vec<String>,
    },

    /// Scripted rofi menus
    Menu {
        #[command(subcommand)]
        kind: MenuKind,
    },

    /// Waybar weather status, or the 7-day rofi forecast
    Weather {
        #[arg(long)]
        forecast: bool,
        #[arg(long, hide = true)]
        refresh: bool,
        #[arg(long, hide = true)]
        retry: bool,
    },

    /// Long-running watchers (mpv profile, AC power profile)
    Watch {
        #[command(subcommand)]
        kind: WatchKind,
    },

    /// Mirror the Hyprland log and capture a stack trace when it hangs
    Guard {
        #[arg(long)]
        once: bool,
        #[arg(long)]
        state_dir: Option<PathBuf>,
    },

    /// Force-sync the mpv profile now (no argument: read the current PPD profile)
    Mpv { profile: Option<String> },

    /// Deploy etc/ into $HOME (used by install.sh)
    Install {
        #[arg(long, default_value = ".")]
        repo_root: PathBuf,
        #[arg(long, hide = true)]
        home: Option<PathBuf>,
    },

    /// Install pinned user-space packages from packages/bundle.toml
    Sync {
        #[arg(long, default_value = ".")]
        repo_root: PathBuf,
        #[arg(long)]
        home: Option<PathBuf>,
        #[arg(long)]
        dry_run: bool,
    },

    /// Undo a deployment (used by install.sh --restore)
    Restore {
        dir: Option<PathBuf>,
        #[arg(long, hide = true)]
        home: Option<PathBuf>,
    },

    /// Remove old ~/.dotfiles-backup-* dirs, keeping the newest N
    PruneBackups {
        #[arg(default_value_t = crate::install::KEEP_BACKUPS)]
        keep: usize,
        #[arg(long, hide = true)]
        home: Option<PathBuf>,
    },

    /// Print a shell completion script (install.sh wires bash up automatically)
    Completion {
        #[arg(value_enum)]
        shell: clap_complete::Shell,
    },

    /// Check runtime dependencies and report what is missing
    Doctor,
}

#[derive(Debug, Subcommand)]
pub enum StatusKind {
    /// CPU package temperature
    Temp,
    /// On-demand Bluetooth state
    Bt,
}

#[derive(Debug, Subcommand)]
pub enum BtAction {
    Status,
    Toggle,
}

#[derive(Debug, Subcommand)]
pub enum OsdTarget {
    Volume {
        #[command(subcommand)]
        action: VolumeAction,
    },
    Brightness {
        #[command(subcommand)]
        action: BrightnessAction,
    },
}

#[derive(Debug, Subcommand)]
pub enum VolumeAction {
    Up,
    Down,
    Mute,
}

#[derive(Debug, Subcommand)]
pub enum BrightnessAction {
    Up,
    Down,
}

#[derive(Debug, Subcommand)]
pub enum WallpaperAction {
    Set { path: PathBuf },
    Unset,
}

#[derive(Debug, Subcommand)]
pub enum ReloadTarget {
    Waybar,
}

#[derive(Debug, Subcommand)]
pub enum WatchKind {
    Mpv {
        #[arg(long)]
        once: bool,
    },
    Power {
        #[arg(long)]
        once: bool,
    },
}

#[derive(Debug, Subcommand)]
pub enum MenuKind {
    Clipboard,
    Emoji {
        #[arg(long)]
        paste: bool,
    },
    Power,
    Launcher,
}
