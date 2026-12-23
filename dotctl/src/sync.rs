use std::collections::{BTreeMap, BTreeSet};
use std::env;
use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};

use anyhow::{Context, Result, bail};

const PACKAGE_LISTS: [&str; 2] = ["packages/arch-official.txt", "packages/debian.txt"];

#[derive(Debug)]
struct Release {
    key: String,
    repo: String,
    version: String,
    asset: String,
    bin: String,
}

#[derive(Debug)]
struct Zinit {
    repo: String,
    version: String,
}

#[derive(Debug)]
struct Manifest {
    releases: Vec<Release>,
    pip: BTreeMap<String, String>,
    zinit: Zinit,
}

pub fn sync(repo_root: &Path, home: &Path, dry_run: bool) -> Result<()> {
    let manifest = read_manifest(&repo_root.join("packages/bundle.toml"))?;
    let machine = uname_machine()?;
    let bin_dir = home.join(".local/bin");
    let scratch = if dry_run { None } else { Some(Scratch::new()?) };
    let mut failures = 0usize;

    for release in &manifest.releases {
        let result = sync_release(release, &bin_dir, &machine, scratch.as_deref(), dry_run);
        if let Err(err) = result {
            eprintln!("error: {}: {err:#}", release.bin);
            failures += 1;
        }
    }

    if let Err(err) = sync_pip(&manifest, dry_run) {
        eprintln!("error: pip: {err:#}");
        failures += 1;
    }

    if let Err(err) = sync_zinit(home, &manifest.zinit, scratch.as_deref(), dry_run) {
        eprintln!("error: zinit: {err:#}");
        failures += 1;
    }

    report_distro_overlap(repo_root, &manifest)?;

    if failures > 0 {
        bail!("{failures} sync step(s) failed");
    }
    Ok(())
}

fn sync_release(
    release: &Release,
    bin_dir: &Path,
    machine: &str,
    scratch: Option<&Path>,
    dry_run: bool,
) -> Result<()> {
    let target = bin_dir.join(&release.bin);
    let fresh = !target.exists();
    if target.exists() {
        let installed = installed_version(&target);
        if installed.as_deref() == Some(release.version.as_str()) {
            println!("ok {} {} (skip)", release.bin, release.version);
            return Ok(());
        }
    }

    let asset = render_asset(release, machine)?;
    let url = release_url(&release.repo, &release.version, &asset);
    if dry_run {
        println!("would download {url} -> {}", target.display());
        return Ok(());
    }

    let scratch = scratch.context("scratch directory missing")?;
    let downloaded = scratch.join(&asset);
    download(&url, &downloaded)?;
    verify_download(scratch, &asset, &release.repo, &release.version)?;

    fs::create_dir_all(bin_dir).with_context(|| format!("create {}", bin_dir.display()))?;
    let staged = bin_dir.join(format!("{}.new", release.bin));

    if asset.ends_with(".tar.gz") {
        let extract = scratch.join(format!("{}-extract", release.key));
        fs::create_dir_all(&extract).with_context(|| format!("create {}", extract.display()))?;
        run_status(
            "tar",
            [
                "-xzf",
                downloaded.to_str().context("asset path is not UTF-8")?,
            ],
            Some(&extract),
            "extract release archive",
        )?;
        let binary = find_binary(&extract, &release.bin)?;
        fs::copy(&binary, &staged)
            .with_context(|| format!("copy {} -> {}", binary.display(), staged.display()))?;
    } else {
        fs::copy(&downloaded, &staged)
            .with_context(|| format!("copy {} -> {}", downloaded.display(), staged.display()))?;
    }

    set_executable(&staged)?;
    fs::rename(&staged, &target)
        .with_context(|| format!("rename {} -> {}", staged.display(), target.display()))?;
    println!("installed {} {}", release.bin, release.version);
    if fresh && release.bin == "tldr" {
        update_tealdeer_cache(&target);
    }
    Ok(())
}

/// tealdeer needs a page cache (`tealdeer --update`, downloads from the
/// network); a failure here is only a warning — the cache can be filled
/// later by running the same command. tealdeer 1.9 has no `setup`
/// subcommand: a bare `tealdeer setup` is parsed as a page name.
fn update_tealdeer_cache(target: &Path) {
    match Command::new(target).arg("--update").status() {
        Ok(status) if status.success() => println!("tealdeer cache updated"),
        Ok(status) => eprintln!("warning: tealdeer --update exited with {status}; run it later"),
        Err(err) => eprintln!("warning: cannot run tealdeer --update: {err}"),
    }
}

fn render_asset(release: &Release, machine: &str) -> Result<String> {
    let arch = arch_for(&release.asset, machine)?;
    Ok(release
        .asset
        .replace("{version}", &release.version)
        .replace("{arch}", arch))
}

fn arch_for(asset: &str, machine: &str) -> Result<&'static str> {
    if asset.contains("linux_{arch}") {
        match machine {
            "x86_64" => Ok("amd64"),
            "aarch64" => Ok("arm64"),
            other => bail!("unsupported architecture for fzf-style asset: {other}"),
        }
    } else {
        match machine {
            "x86_64" => Ok("x86_64"),
            "aarch64" => Ok("aarch64"),
            other => bail!("unsupported architecture: {other}"),
        }
    }
}

fn release_url(repo: &str, version: &str, asset: &str) -> String {
    format!("https://github.com/{repo}/releases/download/v{version}/{asset}")
}

fn installed_version(target: &Path) -> Option<String> {
    let output = Command::new(target).arg("--version").output().ok()?;
    let mut text = String::from_utf8_lossy(&output.stdout).into_owned();
    text.push('\n');
    text.push_str(&String::from_utf8_lossy(&output.stderr));
    extract_version(&text).map(str::to_owned)
}

/// First `X.Y.Z` run in `text`; a leading `v` and trailing noise are ignored.
fn extract_version(text: &str) -> Option<&str> {
    let bytes = text.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        if !bytes[i].is_ascii_digit() {
            i += 1;
            continue;
        }
        let start = i;
        let mut groups = 0;
        while i < bytes.len() && groups < 3 {
            if bytes[i].is_ascii_digit() {
                while i < bytes.len() && bytes[i].is_ascii_digit() {
                    i += 1;
                }
                groups += 1;
            } else if i + 1 < bytes.len() && bytes[i] == b'.' && bytes[i + 1].is_ascii_digit() {
                i += 1;
            } else {
                break;
            }
        }
        if groups == 3 {
            return Some(&text[start..i]);
        }
        i = start + 1;
    }
    None
}

fn verify_download(scratch: &Path, asset: &str, repo: &str, version: &str) -> Result<()> {
    let base = format!("https://github.com/{repo}/releases/download/v{version}");

    let sums = scratch.join("SHA256SUMS");
    if download_optional(&format!("{base}/SHA256SUMS"), &sums)?
        && let Ok(text) = fs::read_to_string(&sums)
        && let Some(hash) = checksum_from_sumfile(&text, asset)
    {
        return verify_hash(scratch, asset, hash);
    }

    let sidecar = scratch.join(format!("{asset}.sha256"));
    if download_optional(&format!("{base}/{asset}.sha256"), &sidecar)?
        && let Ok(text) = fs::read_to_string(&sidecar)
        && let Some(hash) = first_hash(&text)
    {
        return verify_hash(scratch, asset, hash);
    }

    eprintln!("warning: no checksum available for {asset}; continuing");
    Ok(())
}

fn checksum_from_sumfile(text: &str, asset: &str) -> Option<String> {
    text.lines().find_map(|line| {
        let mut parts = line.split_whitespace();
        let hash = parts.next()?;
        let file = parts.last()?;
        (hash.len() == 64
            && hash.chars().all(|c| c.is_ascii_hexdigit())
            && Path::new(file).file_name()?.to_string_lossy() == asset)
            .then(|| hash.to_owned())
    })
}

fn first_hash(text: &str) -> Option<String> {
    text.split_whitespace()
        .map(str::to_owned)
        .find(|token| token.len() == 64 && token.chars().all(|c| c.is_ascii_hexdigit()))
}

fn verify_hash(scratch: &Path, asset: &str, hash: String) -> Result<()> {
    let check = scratch.join("dotctl-sync-check.sha256");
    fs::write(&check, format!("{hash}  {asset}\n"))
        .with_context(|| format!("write {}", check.display()))?;
    run_status(
        "sha256sum",
        [
            "--check",
            check.to_str().context("check path is not UTF-8")?,
        ],
        Some(scratch),
        "verify checksum",
    )?;
    Ok(())
}

fn find_binary(root: &Path, bin: &str) -> Result<PathBuf> {
    let mut candidates = Vec::new();
    find_binary_walk(root, bin, &mut candidates)?;
    candidates.sort_by_key(|path| {
        let executable = path
            .metadata()
            .map(|meta| meta.permissions().mode() & 0o111 != 0)
            .unwrap_or(false);
        (!executable, path.components().count())
    });
    candidates
        .into_iter()
        .next()
        .with_context(|| format!("find {bin} in extracted archive"))
}

fn find_binary_walk(root: &Path, bin: &str, candidates: &mut Vec<PathBuf>) -> Result<()> {
    for entry in fs::read_dir(root).with_context(|| format!("read {}", root.display()))? {
        let entry = entry?;
        let path = entry.path();
        let kind = entry.file_type()?;
        if kind.is_dir() {
            find_binary_walk(&path, bin, candidates)?;
        } else if (kind.is_file() || kind.is_symlink())
            && path.file_name().and_then(|name| name.to_str()) == Some(bin)
        {
            candidates.push(path);
        }
    }
    Ok(())
}

fn sync_pip(manifest: &Manifest, dry_run: bool) -> Result<()> {
    let Some(pip) = find_pip() else {
        println!("skipped pip packages (no pip, pip3, or python3 -m pip)");
        return Ok(());
    };

    for (name, version) in &manifest.pip {
        let installed = pip_show(&pip, name);
        if installed.as_deref() == Some(version.as_str()) {
            println!("ok {name} {version} (skip)");
            continue;
        }
        if dry_run {
            println!("would run pip install --user --upgrade {name}=={version}");
            continue;
        }
        let output = Command::new(&pip[0])
            .args(&pip[1..])
            .args(pip_install_args(name, version, &[]))
            .output()
            .with_context(|| format!("run {} install", pip.join(" ")))?;
        if output.status.success() {
            println!("installed {name} {version}");
            continue;
        }
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_owned();
        if is_externally_managed(&stderr) {
            // PEP 668 (Debian and friends): the user site is only writable
            // with --break-system-packages; retry once with it.
            let retry = Command::new(&pip[0])
                .args(&pip[1..])
                .args(pip_install_args(
                    name,
                    version,
                    &["--break-system-packages"],
                ))
                .output()
                .with_context(|| {
                    format!("run {} install --break-system-packages", pip.join(" "))
                })?;
            if !retry.status.success() {
                bail!(
                    "pip install {name}=={version} (--break-system-packages): {}",
                    String::from_utf8_lossy(&retry.stderr).trim()
                );
            }
            println!("installed {name} {version} (--break-system-packages)");
            continue;
        }
        bail!("pip install {name}=={version}: {stderr}");
    }
    Ok(())
}

/// Build the argv for `pip install` of `name==version`: the standard flags,
/// then `extra` (e.g. `--break-system-packages` on PEP 668 systems), then
/// the pinned requirement.
fn pip_install_args(name: &str, version: &str, extra: &[&str]) -> Vec<String> {
    let mut args = vec![
        "install".to_owned(),
        "--user".to_owned(),
        "--upgrade".to_owned(),
    ];
    args.extend(extra.iter().map(|flag| (*flag).to_owned()));
    args.push(format!("{name}=={version}"));
    args
}

/// True when pip refused because the environment is PEP 668
/// externally-managed; the retry adds `--break-system-packages`.
fn is_externally_managed(stderr: &str) -> bool {
    stderr.contains("externally-managed-environment")
}

fn find_pip() -> Option<Vec<String>> {
    let candidates: [&[&str]; 3] = [&["pip"], &["pip3"], &["python3", "-m", "pip"]];
    candidates.into_iter().find_map(|base| {
        let mut probe = base.to_vec();
        probe.push("--version");
        let ok = Command::new(probe[0])
            .args(&probe[1..])
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .status()
            .map(|status| status.success())
            .unwrap_or(false);
        ok.then(|| base.iter().map(|s| (*s).to_owned()).collect())
    })
}

fn pip_show(pip: &[String], name: &str) -> Option<String> {
    let output = Command::new(&pip[0])
        .args(&pip[1..])
        .args(["show", name])
        .output()
        .ok()?;
    if !output.status.success() {
        return None;
    }
    String::from_utf8_lossy(&output.stdout)
        .lines()
        .find_map(|line| {
            line.strip_prefix("Version:")
                .map(|value| value.trim().to_owned())
        })
}

fn sync_zinit(home: &Path, zinit: &Zinit, scratch: Option<&Path>, dry_run: bool) -> Result<()> {
    let parent = home.join(".local/share/zinit");
    let target = parent.join("zinit.git");
    // Git checkouts have .git, tarball fallbacks do not; zinit.zsh is the
    // file .zshrc actually sources and identifies both complete installs.
    if target.join("zinit.zsh").is_file() {
        println!("ok zinit (skip)");
        return Ok(());
    }
    if dry_run {
        let method = if have_cmd("git") {
            "git clone"
        } else {
            "download tarball"
        };
        println!(
            "would install zinit v{} ({method}) -> {}",
            zinit.version,
            target.display()
        );
        return Ok(());
    }

    fs::create_dir_all(&parent).with_context(|| format!("create {}", parent.display()))?;
    if have_cmd("git") {
        if target.exists() {
            fs::remove_dir_all(&target).with_context(|| format!("remove {}", target.display()))?;
        }
        let repo = format!("https://github.com/{}.git", zinit.repo);
        let tag = format!("v{}", zinit.version);
        run_status(
            "git",
            [
                "clone",
                "--depth",
                "1",
                "--branch",
                &tag,
                &repo,
                target.to_str().context("zinit path is not UTF-8")?,
            ],
            None,
            "clone zinit",
        )?;
    } else {
        let scratch = scratch.context("scratch directory missing")?;
        let tarball = scratch.join("zinit.tar.gz");
        let url = format!(
            "https://github.com/{}/archive/refs/tags/v{}.tar.gz",
            zinit.repo, zinit.version
        );
        download(&url, &tarball)?;
        let extracted = scratch.join("zinit-extract");
        if extracted.exists() {
            fs::remove_dir_all(&extracted)
                .with_context(|| format!("remove {}", extracted.display()))?;
        }
        fs::create_dir_all(&extracted)
            .with_context(|| format!("create {}", extracted.display()))?;
        run_status(
            "tar",
            [
                "-xzf",
                tarball.to_str().context("tarball path is not UTF-8")?,
                "-C",
                extracted.to_str().context("extract path is not UTF-8")?,
            ],
            None,
            "extract zinit tarball",
        )?;
        let checkout = fs::read_dir(&extracted)
            .with_context(|| format!("read {}", extracted.display()))?
            .flatten()
            .map(|entry| entry.path())
            .find(|path| path.join("zinit.zsh").is_file())
            .with_context(|| format!("find zinit.zsh in {}", extracted.display()))?;
        if target.exists() {
            fs::remove_dir_all(&target).with_context(|| format!("remove {}", target.display()))?;
        }
        fs::rename(&checkout, &target)
            .with_context(|| format!("rename {} -> {}", checkout.display(), target.display()))?;
    }
    println!("installed zinit v{}", zinit.version);
    Ok(())
}

fn report_distro_overlap(repo_root: &Path, manifest: &Manifest) -> Result<()> {
    let managed: BTreeSet<&str> = manifest
        .releases
        .iter()
        .map(|release| release.bin.as_str())
        .chain(manifest.pip.keys().map(String::as_str))
        .collect();
    let mut reported = BTreeSet::<String>::new();

    for rel in PACKAGE_LISTS {
        let path = repo_root.join(rel);
        let text = fs::read_to_string(&path).with_context(|| format!("read {}", path.display()))?;
        for line in text.lines() {
            let name = line.trim();
            if name.is_empty() || name.starts_with('#') {
                continue;
            }
            if managed.contains(name) && reported.insert(name.to_owned()) {
                println!(
                    "发行版清单也有 {name}；~/.local/bin 的固定版在 PATH 上优先，发行版包保留作回退"
                );
            }
        }
    }
    Ok(())
}

fn read_manifest(path: &Path) -> Result<Manifest> {
    let text = fs::read_to_string(path).with_context(|| format!("read {}", path.display()))?;
    let table = text
        .parse::<toml::Table>()
        .with_context(|| format!("parse {}", path.display()))?;
    let releases_table = table
        .get("release")
        .and_then(toml::Value::as_table)
        .context("missing [release] table")?;

    let mut releases = Vec::new();
    for (key, value) in releases_table {
        let entry = value
            .as_table()
            .with_context(|| format!("release.{key} must be a table"))?;
        releases.push(Release {
            key: key.clone(),
            repo: string_field(entry, key, "repo")?,
            version: string_field(entry, key, "version")?,
            asset: string_field(entry, key, "asset")?,
            bin: string_field(entry, key, "bin")?,
        });
    }
    releases.sort_by(|a, b| a.key.cmp(&b.key));

    let pip_table = table
        .get("pip")
        .and_then(toml::Value::as_table)
        .context("missing [pip] table")?;
    let pip = pip_table
        .iter()
        .map(|(name, value)| {
            value
                .as_str()
                .map(str::to_owned)
                .with_context(|| format!("pip.{name} must be a version string"))
                .map(|version| (name.clone(), version))
        })
        .collect::<Result<BTreeMap<_, _>>>()?;

    let zinit_table = table
        .get("zinit")
        .and_then(toml::Value::as_table)
        .context("missing [zinit] table")?;
    let zinit = Zinit {
        repo: string_field(zinit_table, "zinit", "repo")?,
        version: string_field(zinit_table, "zinit", "version")?,
    };

    Ok(Manifest {
        releases,
        pip,
        zinit,
    })
}

fn string_field(table: &toml::Table, key: &str, field: &str) -> Result<String> {
    table
        .get(field)
        .and_then(toml::Value::as_str)
        .map(str::to_owned)
        .with_context(|| format!("release.{key}.{field} must be a string"))
}

fn have_cmd(cmd: &str) -> bool {
    let Some(path) = env::var_os("PATH") else {
        return false;
    };
    env::split_paths(&path).any(|dir| dir.join(cmd).is_file())
}

fn uname_machine() -> Result<String> {
    let output = Command::new("uname")
        .arg("-m")
        .output()
        .context("run uname -m")?;
    if !output.status.success() {
        bail!("uname -m failed");
    }
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_owned())
}

fn curl_common_args() -> [&'static str; 9] {
    [
        "-fsSL",
        "--connect-timeout",
        "15",
        "--max-time",
        "300",
        "--retry",
        "2",
        "--retry-delay",
        "1",
    ]
}

fn download(url: &str, target: &Path) -> Result<()> {
    let status = Command::new("curl")
        .args(curl_common_args())
        .args(["-o"])
        .arg(target)
        .arg(url)
        .status()
        .with_context(|| format!("run curl for {url}"))?;
    if !status.success() {
        bail!("curl exited with {status}");
    }
    Ok(())
}

fn download_optional(url: &str, target: &Path) -> Result<bool> {
    match Command::new("curl")
        .args(curl_common_args())
        .args(["-o"])
        .arg(target)
        .arg(url)
        .stderr(std::process::Stdio::null())
        .status()
    {
        Ok(status) => Ok(status.success()),
        Err(err) => {
            eprintln!("warning: cannot probe {url}: {err}");
            Ok(false)
        }
    }
}

fn run_status(
    program: &str,
    args: impl IntoIterator<Item = impl AsRef<std::ffi::OsStr>>,
    current_dir: Option<&Path>,
    what: &str,
) -> Result<()> {
    let mut command = Command::new(program);
    command.args(args);
    if let Some(dir) = current_dir {
        command.current_dir(dir);
    }
    let status = command
        .status()
        .with_context(|| format!("run {program} ({what})"))?;
    if !status.success() {
        bail!("{program} exited with {status} ({what})");
    }
    Ok(())
}

fn set_executable(path: &Path) -> Result<()> {
    fs::set_permissions(path, fs::Permissions::from_mode(0o755))
        .with_context(|| format!("chmod +x {}", path.display()))
}

struct Scratch(PathBuf);

impl Scratch {
    fn new() -> Result<Self> {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .context("clock is before Unix epoch")?
            .as_nanos();
        let path = std::env::temp_dir().join(format!("dotctl-sync-{}-{nanos}", std::process::id()));
        fs::create_dir_all(&path).with_context(|| format!("create {}", path.display()))?;
        Ok(Self(path))
    }
}

impl std::ops::Deref for Scratch {
    type Target = Path;

    fn deref(&self) -> &Self::Target {
        &self.0
    }
}

impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn release(key: &str, asset: &str, version: &str) -> Release {
        Release {
            key: key.to_owned(),
            repo: "example/tool".to_owned(),
            version: version.to_owned(),
            asset: asset.to_owned(),
            bin: key.to_owned(),
        }
    }

    #[test]
    fn asset_templates_use_the_right_arch_naming() {
        assert_eq!(
            render_asset(
                &release(
                    "zoxide",
                    "zoxide-{version}-{arch}-unknown-linux-musl.tar.gz",
                    "0.11.0"
                ),
                "x86_64",
            )
            .unwrap(),
            "zoxide-0.11.0-x86_64-unknown-linux-musl.tar.gz"
        );
        assert_eq!(
            render_asset(
                &release("fzf", "fzf-{version}-linux_{arch}.tar.gz", "0.76.0"),
                "x86_64",
            )
            .unwrap(),
            "fzf-0.76.0-linux_amd64.tar.gz"
        );
        assert_eq!(
            render_asset(
                &release("fzf", "fzf-{version}-linux_{arch}.tar.gz", "0.76.0"),
                "aarch64",
            )
            .unwrap(),
            "fzf-0.76.0-linux_arm64.tar.gz"
        );
        assert_eq!(
            render_asset(
                &release(
                    "starship",
                    "starship-{arch}-unknown-linux-musl.tar.gz",
                    "1.28.1"
                ),
                "aarch64",
            )
            .unwrap(),
            "starship-aarch64-unknown-linux-musl.tar.gz"
        );
    }

    #[test]
    fn extracts_the_first_three_component_version() {
        assert_eq!(extract_version("starship 1.28.1\n"), Some("1.28.1"));
        assert_eq!(extract_version("v0.76.0 (abc def)"), Some("0.76.0"));
        assert_eq!(extract_version("tealdeer 1.9.1"), Some("1.9.1"));
        assert_eq!(extract_version("zoxide 0.11.0-nightly"), Some("0.11.0"));
        assert_eq!(extract_version("no version here"), None);
    }

    #[test]
    fn find_binary_prefers_executable_and_shallowest() {
        let root = std::env::temp_dir().join(format!(
            "dotctl-sync-find-{}-{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let deep = root.join("deep/nested");
        fs::create_dir_all(&deep).unwrap();
        fs::write(root.join("tool"), b"not executable").unwrap();
        fs::write(deep.join("tool"), b"executable").unwrap();
        fs::set_permissions(root.join("tool"), fs::Permissions::from_mode(0o644)).unwrap();
        fs::set_permissions(deep.join("tool"), fs::Permissions::from_mode(0o755)).unwrap();

        let found = find_binary(&root, "tool").unwrap();
        assert_eq!(found, deep.join("tool"));
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn pip_install_args_place_extra_flags_before_the_requirement() {
        assert_eq!(
            pip_install_args("thefuck", "3.32", &[]),
            ["install", "--user", "--upgrade", "thefuck==3.32"]
        );
        assert_eq!(
            pip_install_args("thefuck", "3.32", &["--break-system-packages"]),
            [
                "install",
                "--user",
                "--upgrade",
                "--break-system-packages",
                "thefuck==3.32"
            ]
        );
    }

    #[test]
    fn detects_pep_668_externally_managed_refusals() {
        assert!(is_externally_managed(
            "error: externally-managed-environment\n× This environment is externally managed"
        ));
        assert!(!is_externally_managed(
            "error: could not find a version that satisfies the requirement"
        ));
    }

    #[test]
    fn dry_run_leaves_home_untouched() {
        let root = std::env::temp_dir().join(format!(
            "dotctl-sync-dry-{}-{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let repo = root.join("repo");
        let home = root.join("home");
        fs::create_dir_all(repo.join("packages")).unwrap();
        fs::create_dir_all(&home).unwrap();
        fs::write(
            repo.join("packages/bundle.toml"),
            r#"
[release.tool]
repo = "example/tool"
version = "1.2.3"
asset = "tool-{arch}"
bin = "tool"

[pip]
dotctl-sync-absent-pkg = "9.9.9"

[zinit]
repo = "zdharma-continuum/zinit"
version = "3.17.2"
"#,
        )
        .unwrap();
        fs::write(
            repo.join("packages/arch-official.txt"),
            "tool\n# comment\n\n",
        )
        .unwrap();
        fs::write(repo.join("packages/debian.txt"), "other\n").unwrap();

        sync(&repo, &home, true).unwrap();

        assert_eq!(fs::read_dir(&home).unwrap().count(), 0);
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn existing_zinit_checkout_or_fallback_is_skipped() {
        let root = std::env::temp_dir().join(format!(
            "dotctl-sync-zinit-{}-{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let home = root.join("home");
        let target = home.join(".local/share/zinit/zinit.git");
        fs::create_dir_all(&target).unwrap();
        fs::write(target.join("zinit.zsh"), b"# zinit\n").unwrap();
        let zinit = Zinit {
            repo: "zdharma-continuum/zinit".to_owned(),
            version: "3.17.2".to_owned(),
        };

        sync_zinit(&home, &zinit, None, false).unwrap();
        assert_eq!(
            fs::read_to_string(target.join("zinit.zsh")).unwrap(),
            "# zinit\n"
        );
        fs::remove_dir_all(root).unwrap();
    }
}
