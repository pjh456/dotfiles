mod doctor;
mod status;

use std::env;
use std::path::PathBuf;

use anyhow::{Context, Result};

use crate::cli::{
    BtAction, Cli, Command, MenuKind, OsdTarget, ReloadTarget, WallpaperAction, WatchKind,
};
use crate::{
    bluez, guard, install, menu, mpv, osd, power, power_watch, reload, rofi, sync, wallpaper,
    weather,
};

pub fn run(cli: Cli) -> Result<()> {
    match cli.command {
        Command::Status { kind } => status::run(kind),
        Command::Bt { action } => match action {
            BtAction::Status => {
                status::bt().print();
                Ok(())
            }
            BtAction::Toggle => bluez::toggle(),
        },
        Command::Osd { target } => match target {
            OsdTarget::Volume { action } => osd::volume(action),
            OsdTarget::Brightness { action } => osd::brightness(action),
        },
        Command::Wallpaper { action } => match action {
            WallpaperAction::Set { path } => wallpaper::set(&path),
            WallpaperAction::Unset => wallpaper::unset(),
        },
        Command::OnBattery => {
            std::process::exit(if power::ac_online() { 1 } else { 0 });
        }
        Command::Reload { target } => match target {
            ReloadTarget::Waybar => reload::waybar(),
        },
        Command::Rofi { args } => rofi::toggle(&args),
        Command::Menu { kind } => match kind {
            MenuKind::Clipboard => menu::clipboard(),
            MenuKind::Emoji { paste } => menu::emoji(paste),
            MenuKind::Power => menu::power(),
            MenuKind::Launcher => menu::launcher(),
        },
        Command::Weather {
            forecast,
            refresh,
            retry,
        } => {
            if refresh {
                if retry {
                    weather::refresh_with_retries()
                } else {
                    weather::refresh()
                }
            } else if forecast {
                weather::forecast()
            } else {
                weather::status()
            }
        }
        Command::Watch { kind } => match kind {
            WatchKind::Mpv { once } => mpv::watch(once),
            WatchKind::Power { once } => power_watch::watch(once),
        },
        Command::Guard { once, state_dir } => guard::run(once, state_dir),
        Command::Mpv { profile } => mpv::switch(profile.as_deref()),
        Command::Install { repo_root, home } => {
            install::install(&repo_root, &home.unwrap_or_else(default_home))
        }
        Command::Sync {
            repo_root,
            home,
            dry_run,
        } => sync::sync(&repo_root, &home.unwrap_or_else(default_home), dry_run),
        Command::Restore { dir, home } => install::restore(&home.unwrap_or_else(default_home), dir),
        Command::PruneBackups { keep, home } => {
            let removed = install::prune_backups(&home.unwrap_or_else(default_home), keep)?;
            if removed == 0 {
                println!("nothing to prune");
            }
            Ok(())
        }
        Command::Completion { shell } => {
            // -h/-V/--help/--version are noise in tab completion; the real
            // parser keeps them, only this generated copy drops them.
            let mut cmd = strip_help_flags(<crate::cli::Cli as clap::CommandFactory>::command());
            clap_complete::generate(shell, &mut cmd, "dotctl", &mut std::io::stdout());
            Ok(())
        }
        Command::Doctor => doctor::run(),
    }
}

fn default_home() -> PathBuf {
    env::var_os("HOME")
        .map(PathBuf::from)
        .context("HOME is not set")
        .unwrap_or_else(|err| {
            eprintln!("dotctl: {err:#}");
            std::process::exit(1);
        })
}

/// Disable the auto help/version flags on `cmd` and every subcommand, so
/// completion scripts do not list them alongside real subcommands. clap's
/// builder methods consume `self`, hence the by-value recursion.
fn strip_help_flags(cmd: clap::Command) -> clap::Command {
    cmd.mut_subcommands(strip_help_flags)
        .disable_help_flag(true)
        .disable_version_flag(true)
}
