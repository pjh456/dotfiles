mod bluez;
mod cli;
mod cmd;
mod daemon;
mod guard;
mod install;
mod menu;
mod mpv;
mod notify;
mod osd;
mod power;
mod power_watch;
mod ppd;
mod reload;
mod rofi;
mod sync;
mod sysfs;
mod wallpaper;
mod waybar;
mod weather;

use clap::Parser;

fn main() {
    // Rust ignores SIGPIPE by default; restore the Unix behaviour so piping
    // output to head/less exits quietly instead of panicking on a broken pipe.
    // SAFETY: signal() with SIG_DFL only resets the handler disposition.
    unsafe {
        libc::signal(libc::SIGPIPE, libc::SIG_DFL);
    }

    let cli = cli::Cli::parse();

    if let Err(err) = cmd::run(cli) {
        eprintln!("dotctl: {err:#}");
        std::process::exit(1);
    }
}
