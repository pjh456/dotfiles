# Hyprland 配置（Dotfiles）

[English](../README.md) | 中文

我的个人 Arch dotfiles：带 systemd 用户服务管理的 Hyprland 配置，外加 shell 及部分编辑器周边配置。

交互式教程：<https://pjh456.github.io/dotfiles/> —— 浏览器内的 3D 机械键盘，
支持平面视图切换与 WebGL 不可用自动回退，以及快捷键呼吸提示、快捷键卡片、
Waybar/SwayNC 预览与模拟桌面效果。本地开发说明见
[tutorial/README.md](tutorial/README.md)。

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

<!-- 快捷键表由 etc/.config/hypr/bindings.lua 生成；修改该文件后运行 `lua5.4 scripts/keybinds.lua --write`。 -->
<!-- keybinds:begin -->
| 按键                         | 功能                                                                                      |
| ---------------------------- | ----------------------------------------------------------------------------------------- |
| `Super + Return`             | 打开 foot 终端                                                                            |
| `Super + Space`              | 打开 Rofi 应用启动器                                                                      |
| `Super + .`                  | 彩色 emoji 选择器（直接输入到焦点窗口；没装 wtype 时复制到剪贴板；QQ 中改为 Ctrl+V 粘贴） |
| `Super + V`                  | 剪贴板历史（cliphist + rofi）                                                             |
| `Super + W`                  | 天气弹窗（与点击左上角 Waybar 天气模块相同的 7 天预报）                                   |
| `Super + N`                  | 切换通知中心（swaync）                                                                    |
| `Super + Q`                  | 关闭当前焦点窗口                                                                          |
| `Alt + Tab`                  | Hyprswitch 窗口切换                                                                       |
| `Super + F`                  | 切换当前焦点窗口全屏                                                                      |
| `Super + Left/Right/Up/Down` | 向方向键方向切换窗口焦点                                                                  |
| `Super + R`                  | 缩放模式（方向键调整焦点窗口大小）                                                        |
| `Super + 1-5`                | 切换工作区                                                                                |
| `Super + Shift + 1-5`        | 移动窗口到工作区                                                                          |
| `Super + Escape`             | 退出 Hyprland 会话                                                                        |
| `Super + L`                  | 电源菜单（关机/重启/锁屏/休眠/注销）                                                      |
| `Super + F5`                 | 重载 Hyprland + 重启 Waybar                                                               |
| `Ctrl + Alt + A`             | 区域截图（hyprshot 区域 + 冻结，复制到剪贴板）                                            |
| `XF86Audio*`                 | 音量加/减/静音 OSD 弹窗（swaync）                                                         |
| `XF86MonBrightness*`         | 亮度加/减 OSD 弹窗（swaync）                                                              |
<!-- keybinds:end -->

Waybar 蓝牙图标同样可以点击：点击会解除 rfkill、启动 `bluetooth.service` 并打开适配器，然后打开 `blueman-manager`（服务已在运行时只打开管理器）。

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
├── scripts/                   # 仓库工具（快捷键导出/文档生成）
├── tutorial/                  # Vite + React 教程网页（bun，部署到 Pages）
├── dotctl/                    # Rust CLI（单个静态 musl 二进制）
├── docs/                      # install / architecture / dotctl + zh/ 中文镜像
├── packages/                  # pacman / AUR / apt 清单（CI 校验）
├── system/                    # /etc 模板（sudoers、udev、TLP），由 install.sh 安装
├── etc/                       # $HOME 的 1:1 镜像（install.sh 拷贝就位）
│   ├── .bashrc / .bash_profile / .zshenv / .zshrc / .gitconfig
│   └── .config/               # hypr、zsh（模块 + 缩写）、fsh、waybar、rofi、swaync、fcitx5、foot、systemd/user、dotctl（天气）等
└── .github/workflows/         # shellcheck/JSON/快捷键/安装测试 + dotctl CI/release + 教程 Pages
```
