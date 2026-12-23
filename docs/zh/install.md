# 安装

[← 返回](../README-zh.md)

已在 Arch / CachyOS 和 Debian（testing）上验证。

```bash
git clone https://github.com/pjh456/dotfiles ~/dotfiles
~/dotfiles/install.sh --packages
```

## `install.sh` 都做了什么

不带参数时：

- 把已存在的 dotfiles 备份到 `~/.dotfiles-backup-<时间戳>/`，然后调用
  `dotctl install` 把 `etc/` 里的内容作为普通文件复制到 `$HOME`
  （备份、manifest 和 prune 都在 Rust 里）；每次部署还会把备份目录
  裁剪到只剩最新的 5 个；
- 把固定版本的 `dotctl` release 装到 `~/.local/bin`（校验 checksum；
  `--no-cli` 只使用已有二进制，`--cli-from-source` 强制本地编译）；
- 为 `dotctl` 生成 bash/zsh 补全脚本（`~/.local/share/dotctl/completion.bash`
  和 `completion.zsh`，由 `.bashrc`/`.zshrc` source）；其他 shell 用
  `dotctl completion <shell>` 打印；
- 调用 `dotctl sync`，按 `packages/bundle.toml` 安装固定的用户态包栈：
  GitHub release 装入 `~/.local/bin`，pip 包走 `--user`，zinit clone 到
  `~/.local/share/zinit/zinit.git`（缺 git 时退回 tarball；`--no-sync`
  跳过这步）。`.zshrc` 按顺序 source `~/.config/zsh/` 下的交互模块
  （options、plugins、completion、keybindings、tools、aliases、tokens），
  环境变量和 fzf 默认值放在 `~/.zshenv` 以覆盖所有 zsh 实例；zsh 插件
  通过 zinit 从 GitHub 加载并固定到具体 tag 或 commit，不再依赖发行版
  的 zsh 插件包（`zsh-defer` 把较慢的 fzf、zoxide、thefuck 初始化推迟到
  首次提示符之后）；fast-syntax-highlighting 的 Catppuccin Mocha 覆盖层在
  `~/.config/fsh/overlay.ini`，zsh-abbr 缩写从 `~/.config/zsh/abbreviations`
  读取；
- 启用主程序已安装的会话服务（`systemctl --user`）；
- 写入按需蓝牙的 NOPASSWD sudoers 规则（`systemctl` start/stop 和
  `rfkill unblock`，模板 `system/bluetooth-ondemand.sudoers`），并记住
  已写入，重跑时不再要求输入密码；
- 写入背光 udev 规则（`system/90-backlight.rules`），给 `video` 组
  `/sys/class/backlight/*/brightness` 的写权限，让 `brightnessctl` 免
  sudo 可用（需要时把用户加入 `video` 组；其他机器上可能要重新登录）；
- 写入 `/etc/tlp.d/90-dotfiles-profile.conf`（模板
  `system/90-dotfiles-profile.conf`），把三档电源策略完整固定下来：
  AC 用 `PRF`、手动中间档 `BAL`、电池 `SAV`（governor/EPP/`max_perf`/boost、
  ASPM、GPU、Wi-Fi、声音省电），并使用 `_ON_PRF`/`_ON_BAL`/`_ON_SAV` 新键名，
  不再依赖 `/etc/tlp.conf` 里的 `_ON_AC`/`_ON_BAT` 旧别名；没有 TLP PPD
  接口时仍由 dotctl watcher 兜底。`platform_profile` 固定为 `balanced`：
  Bitland WMI 驱动只允许在圆口 DC 供电时切性能档（纯 USB-C 机器切不了），
  而且 EC 会忽略 `low-power`；
- 注释掉 `/etc/acpi/handler.sh` 里的音量/亮度命令（仅当装了 `acpid`），
  避免 acpid 和 Hyprland 的多媒体键绑定对同一次按键各执行一遍。

## 选项

| 选项 | 作用 |
|---|---|
| `--packages` | 额外安装所需软件包——官方源走 `pacman`（Arch）或 `apt`（Debian），若检测到 `yay`/`paru`/`buttercup` 则 AUR 走它们；Debian 上改为打印需要手动编译的清单。清单位于 [`packages/`](../../packages/)，由 CI 对着实时数据库校验。 |
| `--no-<pkg>` | 配合 `--packages` 使用：不安装软件包 `<pkg>`。包名必须存在于当前发行版的清单中，否则报错。 |
| `--restore [DIR]` | 回滚一次部署：停用并停止会话服务、删除已部署的文件（按 `~/.dotfiles-deployed` 清单）、丢弃生成的补全脚本，并从 `DIR` 还原备份的原始文件（默认：最新的 `~/.dotfiles-backup-*`）。sudoers 规则、背光 udev 规则、TLP 策略和 acpid 改动不会回滚。 |
| `--prune-backups [N]` | 删除旧的 `~/.dotfiles-backup-*` 目录，只保留最新的 `N` 个（默认 5）。部署时会自动裁剪；此选项用于不重新部署、只做手动清理。 |
| `--with-cli` | 安装/更新 `dotctl`（默认）。下载固定版本的 `dotctl-v<version>` release 并校验 `SHA256SUMS`，必要时回退到 `cargo build`。 |
| `--cli-from-source` | 不走 release，本地编译 `dotctl`。 |
| `--no-cli` | 不安装/更新 `dotctl`；使用已安装的二进制或 `DOTCTL_BIN`（安装器本身需要它）。 |
| `--no-sync` | 跳过 `dotctl sync`（固定版本 GitHub release、pip 包、zinit）；离线安装和 fake-HOME 测试用。 |
| `--no-systemd` | 跳过 `daemon-reload` 和会话服务启用。 |
| `--no-sudo` | 跳过系统级调整：蓝牙 sudoers 规则、背光 udev 规则、TLP profile 策略、acpid 多媒体键去重。 |
| `-h`, `--help` | 显示用法。 |

伴生包会连带排除：`--no-tlp` 同时排除 `tlp-pd`。

脚本是幂等的——重复运行安全。

首次运行前，确认以下 `pass` 条目已存在（`.bashrc`/`.zshrc` 在 shell 启动时读取）：
`snyk/token`、`huggingface/token`。zsh 配置在条目缺失时会静默跳过。

## Debian 说明

在 Debian 上，`--packages` 通过 `apt` 安装
[`packages/debian.txt`](../../packages/debian.txt)，并打印需要手动编译的软件包。
Debian 稳定版（trixie）的 main 里还没有 hyprland——请用 testing，或 stable
加上 trixie-backports。三个细节：

- `tlp` 与 `power-profiles-daemon` 冲突。waybar 的
  `power-profiles-daemon` 模块（以及 `dotctl watch power` 服务）需要
  `net.hadess.PowerProfiles` D-Bus 接口，tlp 1.10 已内置该功能——在
  `/etc/tlp.conf` 里设置 `TLP_PD_ENABLE=1` 启用。
- Arch 的 `fcitx5-gtk` 在 Debian 上叫 `fcitx5-frontend-gtk3` /
  `fcitx5-frontend-gtk4`。
- Debian 的 `bat` 包把可执行文件装成 `batcat`；安装器会创建
  `~/.local/bin/bat` 软链，让 shell 别名直接可用。

### 手动编译（Debian）

以下没有 Debian 软件包，需从源码构建：

| 包名                        | 源码                                                        |
| -------------------------- | ----------------------------------------------------------- |
| hyprswitch                 | https://github.com/hyprwm/hyprswitch                          |
| hyprshot                   | https://github.com/Gustash/Hyprshot                            |
| yazi                       | https://github.com/sxyazi/yazi                                |
| fonts-jetbrains-mono-nerd   | https://github.com/nerd-fonts/nerd-fonts（安装脚本）          |
| rofi-emoji                 | https://github.com/Mange/rofi-emoji                          |

装完用 `start-hyprland` 启动 Hyprland——重启时发生什么见
[zh/architecture.md](architecture.md)。

## 日常使用

仓库的 `etc/` 是唯一事实来源，`$HOME` 里是普通文件拷贝。修改配置时编辑
仓库里的文件，然后重跑 `~/dotfiles/install.sh` 应用——未变化的文件不动，
变化过的重新拷贝。直接改 `$HOME` 里的文件不会进仓库，想保留的话先拷回
`etc/` 再提交。

首次运行 `install.sh` 后，`dotctl` 的子命令和选项在 bash 和 zsh 里即可 tab 补全
（生成的脚本在 `~/.local/share/dotctl/`；其他 shell 运行 `dotctl completion <shell>`，
按脚本头部说明安装）。

### 包 pin

`dotctl sync`（由 `install.sh` 调用）按
[`packages/bundle.toml`](../../packages/bundle.toml) 安装固定的用户态包栈：
`[release.*]` 条目把 GitHub release 固定到 `~/.local/bin`，`[pip]` 固定
`pip install --user` 的版本。升级时改 `bundle.toml` 里的 `version`，重跑
`install.sh`（或直接 `dotctl sync`）即可；文件格式与安装细节见
[zh/dotctl.md](dotctl.md)。

发行版清单里也有的同名工具（`starship`、`fzf`、`zoxide`、`thefuck`）保留
已装的发行版包作回退；`PATH` 上 `~/.local/bin` 在前，固定版本优先。

### 天气位置

Waybar 天气模块和 `Super + W` 预报读取 `~/.config/dotctl/weather.toml`，
仓库里的副本是 [`etc/.config/dotctl/weather.toml`](../../etc/.config/dotctl/weather.toml)。
修改仓库文件后重跑 `install.sh`（或直接改已部署文件再拷回 `etc/`）即可调整：

- `latitude`、`longitude` — 十进制度数（Open-Meteo 不需要 API key）；
- `place` — Waybar tooltip 和预报标题显示的地名；
- `timezone` — IANA 时区名，例如 `Asia/Shanghai`；
- `ttl_seconds` — 抓取后的预报保持新鲜的时间（默认 `1500`）。

缓存（`${XDG_CACHE_HOME:-$HOME/.cache}/waybar-weather.json`）会记录所在地点
和时区；配置改动后下一次轮询会自动失效重抓。`dotctl doctor` 会打印配置
路径以及文件是否存在。

## 回滚

```bash
~/dotfiles/install.sh --restore            # 用最新备份
~/dotfiles/install.sh --restore <dir>      # 或指定 ~/.dotfiles-backup-*/
```

停用并停止会话服务，删除已部署的文件（按 `~/.dotfiles-deployed` 清单），
丢弃生成的补全脚本，并把备份的原始文件还原。不会回滚的部分：sudoers
规则、背光 udev 规则、TLP 策略、acpid 改动。

每次有冲突的部署都会产生新的备份目录；每次部署只保留最新的 5 个。不想
重新部署、只想手动清理时：

```bash
~/dotfiles/install.sh --prune-backups   # 保留最新 5 个
dotctl prune-backups 2                  # 或保留最新 2 个
```
