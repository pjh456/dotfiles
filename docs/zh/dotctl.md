# dotctl

[← 返回](../README-zh.md)

桌面辅助工具现在是 `~/.local/bin/dotctl` 一个 Rust 二进制。Waybar、Hyprland
快捷键、hypridle 和 systemd user unit 都调它，旧的 shell 脚本已删除。

`install.sh` 会下载固定版本的 `dotctl-v<version>` release（x86_64 musl 静态
二进制），校验 `SHA256SUMS`，下载不可用时回退到本地 `cargo build`。
`--no-cli` 只使用已有二进制（或 `DOTCTL_BIN`），安装器本身仍需要它；
`--cli-from-source` 强制本地编译。

热路径不再 fork 一堆进程：`status temp` 直接读 hwmon（约 0.5ms，旧的
`sensors | awk` 约 20ms）；`status bt` 不再调用 `bluetoothctl`（服务停止时
它可能卡几分钟）；mpv watcher 走 D-Bus 事件驱动，power watcher 每秒读三个
sysfs 文件（只在 AC↔电池转换时动作）。

## 手动命令

| 命令 | 作用 |
|---|---|
| `dotctl wallpaper set <图片>` | 从任意文件设壁纸（走 `hyprpaper`） |
| `dotctl wallpaper unset` | 切回纯黑壁纸（保留 hyprpaper 进程） |
| `dotctl menu power` | Rofi 电源菜单——`Super + L` 也是调它，再按一次关闭 |
| `dotctl menu clipboard` | Rofi 剪贴板历史，复制后带通知 |
| `dotctl menu emoji [--paste]` | 彩色 emoji 选择器；`--paste` 复制并发送 Ctrl+V（QQ 用） |
| `dotctl rofi -show drun` | 切换任意 rofi 菜单：没开就开，已开就关 |
| `dotctl mpv [profile]` | 立即把 `mpv.conf.{PRF,BAL,SAV}` 链接成 `mpv.conf` |
| `dotctl reload waybar` | 改完 waybar 配置后重启它 |
| `dotctl on-battery` | 仅在电池供电时返回 0（给 hypridle 用） |
| `dotctl doctor` | 检查 hwmon、D-Bus、Hyprland socket 和外部命令 |
| `dotctl guard --once` | 探测一次 Hyprland 是否活着；不带 `--once` 常驻镜像日志 |
| `dotctl install --repo-root ~/dotfiles` | 把 `etc/` 部署到 `$HOME`（通常由 `install.sh` 调用） |
| `dotctl sync [--repo-root DIR] [--home DIR] [--dry-run]` | 按 `packages/bundle.toml` 安装用户态包栈：GitHub release 装入 `~/.local/bin`，pip 包走 `--user`，另装固定版本 zinit |
| `dotctl restore [DIR]` | 回滚一次部署（通常由 `install.sh --restore` 调用） |

`sync` 是幂等的：`<bin> --version` 与 pin 一致就跳过；下载优先用 release 的
`SHA256SUMS` 校验，没有则尝试资产旁的 `<asset>.sha256`；pip 包走 `--user`；
zinit 固定在 `~/.local/share/zinit/zinit.git`（已经有 `zinit.zsh` 的目录会
跳过）。`--dry-run` 只打印计划动作，不下载也不写文件。

## 包 pin

`packages/bundle.toml` 是用户态包栈的单一事实源。每个 `[release.<名字>]`
条目用四个键 pin 一个 GitHub release：`repo`（`owner/name`）、`version`
（上游 tag 去掉前导 `v`）、`asset`（资产名模板——`{version}` 替换为所 pin
的版本，`{arch}` 取该资产实际使用的架构串，如 `x86_64` 或 `amd64`）、`bin`
（装入 `~/.local/bin` 的文件名）。`[pip]` pin `pip install --user` 的版本；
`[zinit]` pin 全新安装 zinit 用的仓库和 tag（`v<version>`）。升级就改对应
条目的 `version`，重跑 `dotctl sync`（或调用它的 `install.sh`）。

PEP 668 externally-managed 系统（Debian 等）上，pip 会自动带
`--break-system-packages` 重试一次。新装的 tealdeer（`tldr`）会自动跑一次
`tealdeer --update`，失败仅警告。发行版清单里也有的同名工具（`starship`、
`fzf`、`zoxide`、`thefuck`）保留已装的发行版包作回退——`PATH` 上
`~/.local/bin` 在前，固定版本优先。

## 天气配置

`dotctl weather` 和 `dotctl weather --forecast` 读取
`${XDG_CONFIG_HOME:-$HOME/.config}/dotctl/weather.toml`（仓库模板：
`etc/.config/dotctl/weather.toml`）。必填字段为 `latitude`、`longitude`
（十进制度）、`place`（显示地名）和 `timezone`（IANA 名称，如
`Asia/Shanghai`）；`ttl_seconds` 可选，默认 `1500`。Open-Meteo 不需要
API key。配置缺失或无效时天气显示「天气配置缺失或无效」，不会回落到
硬编码地点；`dotctl doctor` 会显示配置路径。缓存在
`${XDG_CACHE_HOME:-$HOME/.cache}/waybar-weather.json`，其中保存了地点和
时区，配置改动后会自动刷新。

## 配置自动调用

| 命令 | 调用方 |
|---|---|
| `dotctl status temp` | Waybar 温度模块（5 秒轮询） |
| `dotctl status bt`、`dotctl bt toggle` | Waybar 蓝牙模块（5 秒轮询 + 点击） |
| `dotctl weather`、`dotctl weather --forecast` | Waybar 天气模块（30 分钟轮询）/ `Super + W` |
| `dotctl osd volume up\|down\|mute`、`dotctl osd brightness up\|down` | Hyprland 多媒体键 |
| `dotctl menu clipboard\|emoji\|power` | `Super + V`、`Super + .`、`Super + L` |
| `dotctl rofi -show drun` | `Super + Space`、Waybar 左下角 Menu |
| `dotctl watch mpv` | `mpv-profile-watch.service`（zbus PropertiesChanged） |
| `dotctl watch power` | `power-profile.service`（1 秒 sysfs 轮询；只在 AC↔电池转换时动作） |
| `dotctl guard` | `hyprland-guard.service`（日志镜像 + 卡死抓栈） |

电源 profile watcher 和 TLP 的自动切换一样，只在电源来源变化时动作。拔电后
如果你手动切到 `balanced` 或 `performance`，它会一直保持到你下次插拔电源。

## 开发

```bash
cargo test --manifest-path dotctl/Cargo.toml
cargo clippy --manifest-path dotctl/Cargo.toml --all-targets -- -D warnings
```

改完 `dotctl/Cargo.toml` 的版本后打 `dotctl-vX.Y.Z` tag 并推送。release
workflow 会构建 x86_64-musl 静态二进制、校验 tag 与版本一致、发布
`SHA256SUMS`，并在 Arch 容器里对产物做一次冒烟测试。
