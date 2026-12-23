# Hyprland 配置（Dotfiles）

[English](../README.md) | 中文

我的个人 Arch dotfiles：带 systemd 用户服务管理的 Hyprland 配置，外加 shell 及部分编辑器周边配置。

![screenshot](screenshot.png)

## 快速开始

已在 Arch / CachyOS 和 Debian（testing）上验证。

```bash
git clone https://github.com/pjh456/dotfiles ~/dotfiles
~/dotfiles/install.sh --packages
```

安装器是幂等的——重复运行安全，且会先备份现有 dotfiles。完整行为、全部选项、Debian 说明和回滚见 [zh/install.md](zh/install.md)。

## 架构

所有会话守护进程通过 `systemd --user` 绑定到 `hyprland-session.target`：服务随会话启动，Hyprland 退出时自动清理（`mpv-profile-watch` 只需要 D-Bus，挂在 `default.target`）。蓝牙按需启动以省电。完整拓扑、Wayland 原生策略和重启注意事项见 [zh/architecture.md](zh/architecture.md)。

## 快捷键

| 按键                   | 功能                                           |
| ---------------------- | ---------------------------------------------- |
| `Super + Return`      | 打开 foot 终端                                 |
| `Super + Q`           | 关闭窗口                                       |
| `Super + Space`       | Rofi 应用启动器                                |
| `Super + .`           | 彩色 emoji 选择器（直接输入到焦点窗口；没装 `wtype` 时复制到剪贴板） |
| `Super + L`           | 电源菜单（关机/重启/锁屏/休眠/注销）           |
| `Alt + Tab`           | Hyprswitch 窗口切换                            |
| `Super + V`           | 剪贴板历史（cliphist + rofi）                  |
| `Super + W`           | 天气弹窗（与点击左上角 Waybar 天气模块相同的 7 天预报） |
| `Super + N`           | 切换通知中心（swaync）                         |
| `Super + F5`          | 重载 Hyprland + 重启 Waybar                    |
| `Ctrl + Alt + A`      | 区域截图（`hyprshot` 区域 + 冻结，复制到剪贴板） |
| `Super + F`           | 全屏                                           |
| Waybar 蓝牙图标        | 点击：解除 rfkill、启动 `bluetooth.service` 并打开适配器，然后打开 `blueman-manager`（服务已在运行时只打开管理器） |
| `Super + 1-5`         | 切换工作区                                     |
| `Super + Shift + 1-5` | 移动窗口到工作区                               |
| `Super + R`           | 缩放模式（方向键调整大小）                     |
| `XF86Audio*` / `XF86MonBrightness*` | 音量 / 亮度 OSD 弹窗（swaync） |

## 文档

| 文档 | 内容 |
|---|---|
| [zh/install.md](zh/install.md) | `install.sh` 都做了什么、全部选项、Debian 说明、日常使用、回滚 |
| [zh/architecture.md](zh/architecture.md) | systemd 会话拓扑、Wayland 原生策略、按需蓝牙、重启注意事项 |
| [zh/dotctl.md](zh/dotctl.md) | `dotctl` 命令参考、安装通道、开发与发布 |

## 文件结构

```
├── install.sh                 # 部署 / 回滚入口
├── AGENTS.md                  # AI 代理指南（部署 runbook + 仓库规矩）
├── dotctl/                    # Rust CLI（单个静态 musl 二进制）
├── docs/                      # install / architecture / dotctl + zh/ 中文镜像
├── packages/                  # pacman / AUR / apt 清单（CI 校验）
├── system/                    # /etc 模板（sudoers、udev、TLP），由 install.sh 安装
├── etc/                       # $HOME 的 1:1 镜像（install.sh 拷贝就位）
│   ├── .bashrc / .bash_profile / .zshenv / .zshrc / .gitconfig
│   └── .config/               # hypr、zsh（模块 + 缩写）、fsh、waybar、rofi、swaync、fcitx5、foot、systemd/user、dotctl（天气）等
└── .github/workflows/         # shellcheck/JSON/安装测试 + dotctl CI/release
```
