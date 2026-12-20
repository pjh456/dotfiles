# 架构

[← 返回](../README-zh.md)

## 会话服务

所有服务通过 `systemd --user` 管理：

- `hyprland-session.target` — 会话生命周期 target
- `hyprland.lua` 启动时执行 `~/.config/hypr/scripts/init.sh`（通过 `hyprland.start` 事件）
- `init.sh` 把 Wayland 环境变量导入 systemd，然后启动 `hyprland-session.target`
- 所有守护进程（`waybar`、`swaync`、`hyprpaper`、`hypridle`、`fcitx5-daemon`、`power-profile`、`hyprland-guard`）通过 `BindsTo=` / `PartOf=` 绑定到该 target；`mpv-profile-watch` 只需要 D-Bus，挂在 `default.target`

蓝牙是**按需启动**以省电的：空闲时 `bluetooth.service` 和无线电都是关闭的。waybar 的蓝牙模块（`dotctl status bt`）显示当前状态，点击它会先解除 rfkill、启动 `bluetooth.service`（经由 `install.sh` 配置的免密 sudoers 规则）、打开适配器并启动 `blueman-manager`。不使用托盘小程序（`blueman-applet`）。

因此 Hyprland 退出时，所有服务会被自动清理。

## Wayland 原生策略

能跑 Wayland 的都跑 Wayland，让弹窗尺寸/位置由合成器统一管理，而不是 XWayland：

- Qt：`QT_QPA_PLATFORM=wayland;xcb`
- GTK3：`GDK_BACKEND=wayland`（Thunar、pavucontrol、zathura、portal 文件选择窗）；
  `init.sh` 会把它导入 systemd/D-Bus 激活环境
- Firefox：`MOZ_ENABLE_WAYLAND=1`；Chromium：`chrome-flags.conf`；
  QQ：`qq-flags.conf` + `linuxqq-wayland-fix-git`（见下）；
  其他 Electron：`ELECTRON_OZONE_PLATFORM_HINT=auto`
- Steam/Proton、Wine 和少数 SDL 游戏保持 XWayland（这是有意的）。

QQ 即使窗口是原生 Wayland，自己的复制/粘贴代码仍然只走 X11 剪贴板。
`linuxqq-wayland-fix-git`（AUR）会拦截这些调用并把内容发布到 Wayland 剪贴板；
用 `linuxqq-wayland-fix` 启动 QQ，或运行一次
`linuxqq-wayland-fix install` 把原来的「QQ」菜单项替换成修复版。

## 启动 Hyprland

```bash
start-hyprland
```

每次启动都会重启 `hyprland-session.target`，让所有服务重新连上新合成器的 Wayland socket。崩溃重启后服务可能仍是 `active`，但连接早已断开——`fcitx5` 就会这样静默失去输入法，所以只拉起未运行的服务是不够的。若拉起 `init.sh` 的 Hyprland 实例已经消失（快速重启的竞态），脚本会直接退出。
