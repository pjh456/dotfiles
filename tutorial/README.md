# Hyprland Dotfiles 交互式教程

在线地址：<https://pjh456.github.io/dotfiles/>

这是一套由仓库真实配置驱动的浏览器内桌面预览：3D 机械键盘与平面（2D）键盘视图、
快捷键提示与卡片、Waybar 顶栏（真实配置与样式，渲染在 Shadow DOM 中）、Hyprland
窗口边框以及 SwayNC 风格的音量/亮度 OSD。所有颜色、间距、模块顺序、快捷键与说明
都来自 `lua5.4 scripts/desktop.lua --json` 导出的配置包，不在 TypeScript 里手抄。

3D 键盘按用户实拍键盘照片程序化建模：直立的俯视视角、加厚奶油色外壳、白色填充的
键区与键帽间隙、暖白字母键、浅蓝灰修饰键、炭黑功能键（Esc/Enter/Space/方向键），
以及右上角银色旋钮和深色亮面铭牌。没有虚构的媒体键或媒体条：配置里的 5 个 XF86
媒体绑定仍保留在数据与绑定模型中，由真实键盘的媒体键码触发 OSD 与快捷键卡片，但
不会渲染成键帽。

## 本地运行

需要 `bun` 与 `lua5.4`（导出配置包用）。

```bash
cd tutorial
bun install
bun run dev        # 先导出配置包，再启动 Vite 开发服务器（/dotfiles/）
bun run test       # 导出配置包 + bun test（纯逻辑与数据测试）
bun run typecheck  # 导出配置包 + tsc --noEmit
bun run build      # 导出配置包 + 类型检查 + 生成 dist/
```

`dev`、`test`、`typecheck`、`build` 都会先执行 `bun run export`
（`lua5.4 ../scripts/desktop.lua --json src/generated/desktop.json`），因此只要改完
dotfiles 配置再跑任意一个命令即可刷新数据。`src/generated/` 与 `dist/` 不入库。

## 数据从哪来

修改以下文件后重新运行任一 `bun run ...` 命令，即可在教程中看到变化：

- `etc/.config/hypr/bindings.lua`：快捷键列表、分组、中英文标题/描述、子模式
- `etc/.config/hypr/appearance.lua`：窗口边框颜色/角度/圆角、间距等外观
- `etc/.config/waybar/config`：顶栏位置、高度、模块布局与各模块配置
- `etc/.config/waybar/style.css`：Waybar 真实样式（在 Shadow DOM 中生效）
- `etc/.config/swaync/style.css`：SwayNC 样式（用于 OSD 弹窗）

导出脚本会校验配置并生成 `tutorial/src/generated/desktop.json`；前端
`src/data/validate.ts` 会再次校验结构。不要在 TypeScript 里硬编码颜色、间距、
模块顺序或描述。

修改了图标或新增文案后，如字形缺失需重新生成字体子集（见
`src/assets/fonts/README.md`）：

```bash
uv run --with fonttools --with brotli python tutorial/scripts/subset-font.py
```

## 目录结构

```
tutorial/
├── index.html                 # 页面入口（中文标题/描述、本地 favicon）
├── src/
│   ├── App.tsx / main.tsx     # React 挂载
│   ├── styles.css             # 导入按界面区域拆分的样式（样式顺序保持原样）
│   ├── styles/                # base / keyboard / overlays / shortcut-card / reduced-motion
│   ├── generated/             # desktop.json（导出产物，gitignore）
│   ├── data/                  # 配置包加载/校验、类型、颜色与桌面数据测试
│   ├── desktop/               # 桌面外壳：主题变量、Waybar、Hyprland 边框、
│   │                          #   OSD、模拟桌面状态（state/）、模块视图与组件、
│   │                          #   Shadow DOM 宿主、舞台缩放
│   ├── keyboard/              # 键盘视图，按职责分组并通过 barrel 导出：
│   │   ├── model/             #   共用布局、键令牌、配色、按压状态、呼吸参数
│   │   ├── flat/              #   平面视图：布局、板面装饰、键帽/字符、指针钩子
│   │   ├── three/             #   3D 场景：几何（geometry/）、字符贴图、材质、
│   │   │                      #   键盘/部件、弹簧与呼吸动画、灯光环境、Canvas
│   │   └── view/              #   视图模式与持久化、纯过渡状态机、Hook、错误边界
│   ├── interaction/           # 快捷键交互层：绑定模型、提示计算、状态机、
│   │                          #   桌面效果映射、捕获钩子、HUD 与快捷键卡片
│   └── assets/fonts/          # 本地 Nerd Font 子集（WOFF2 + OFL 许可证）
└── scripts/subset-font.py     # 重新生成字体子集
```

跨目录只通过稳定的 barrel 导入：`desktop/` 使用 `keyboard/` 与 `interaction/`
的公开入口，`interaction/` 只依赖 `keyboard/model` 的纯数据模型；`keyboard/model`
不依赖 React 组件或 3D 渲染实现。`keyboard/view/transition.ts` 是纯函数状态机，
负责视图切换、等待 3D 就绪、反转过渡与超时回退，并有独立单元测试。

## 怎么玩

- **锁定修饰键**：点击键盘上的 `Super` / `Ctrl` / `Alt` / `Shift` 可粘滞锁定，
  再按目标键或直接点击键帽触发；再次点击同一键帽解除。点击另一侧的修饰键会把
  锁定切换到那一侧。物理按键仍是按住式。
- **呼吸提示**：按住或锁定修饰键后，可完成的按键会以柔和的冷白偏蓝光呼吸
  （忽明忽暗）；已按住的键、不可达的分支不会亮。打开快捷键卡片时提示暂停。
  `prefers-reduced-motion: reduce` 下改为静态高亮。3D 与平面视图共用同一份
  `hintTokens`，两边提示与暂停行为一致。
- **视图切换**：HUD 提示条上的「平面视图」/「3D 视图」按钮在 3D 与平面键盘之间
  切换（约 260ms 的淡入淡出 + 轻微缩放倾斜过渡，减少动态时关闭），切换不会重置
  修饰键锁定、按住中的键、子模式、打开的卡片、OSD 或提示；过渡期间离场层禁用
  指针事件以避免重复触发。默认在支持 WebGL 时进入 3D，并记住用户上次的选择
  （`localStorage` 键 `dotfiles-tutorial:keyboard-view`）。
- **自动回退**：启动时用临时 canvas 探测 `webgl2` / `webgl`，不可用则直接进入
  平面视图且完全不挂载 3D Canvas。3D 渲染异常（错误边界、WebGL 上下文丢失或
  初始化超时）也会切到平面视图并显示简短状态提示；不支持 WebGL 时切换按钮禁用
  并说明原因。
- **平滑往返**：首次 3D 渲染完成后 Canvas 会保持挂载；切到平面视图时隐藏并暂停
  渲染（不唤醒帧循环），再次切回 3D 直接复用已编译的着色器和纹理，不再重建
  WebGL 上下文。首次进入 3D 也会等第一帧真正渲染完成才开始过渡。
- **平面视图**：由同一份 `BOARD_KEYS` 布局与配色生成 SVG，包含同样的 80 个键帽、
  加厚奶油色外壳、白色键区、银色旋钮与深色铭牌；点击/触摸键帽调用与 3D 相同的
  `onKeyPointerDown/Up(token, keyId)` 回调，按压会下沉、提示会呼吸，窗口级
  `pointerup` / `pointercancel` / 失焦 / 隐藏监听避免卡键。
- **快捷键卡片**：触发绑定会弹出卡片，显示按键、中英文名称与说明；按 `Enter`
  或点击 `OK` 关闭。卡片是模态的，`Tab` 焦点限制在 `OK` 上，关闭后重复按键
  不会重新打开卡片。
- **子模式**：按 `Super + R` 或点击相关键进入缩放模式，提示条显示
  「缩放模式 · Esc 退出」；方向键与 `Esc` 在子模式内生效，退出后恢复。
  进入子模式时会释放用于触发的粘滞修饰键（例如点击锁定的 `Super`），
  关闭卡片后方向键与 `Esc` 直接以呼吸提示显示；子模式内再次点击 `Super`
  再按 `R` 或按 `Esc` 可退出。
- **全屏捕获**：点击提示条上的「全屏捕获」请求全屏并调用
  `navigator.keyboard.lock()`；按 `Esc` 或再次点击退出。浏览器不支持时会提示
  并回退到点击键帽。
- **桌面效果**：真实键盘的音量/亮度媒体键（`AudioVolumeUp/Down/Mute`、
  `BrightnessUp/Down`）会触发对应快捷键卡片、SwayNC 风格 OSD 并更新顶栏数值
  （点击顶栏对应模块/右键同样有效）；`Super + 1-5` 切换工作区；`Super + N`
  切换勿扰通知等。所有配置里可识别的快捷键都能在卡片中看到说明。

## 测试与部署

- `tutorial-pages.yml`：在推送与 PR 上安装依赖（`bun install --frozen-lockfile`），
  运行 `bun run test` 与 `bun run build`，并上传 `tutorial/dist` 作为 Pages 产物；
  只有推送到 `master` 时才部署到 <https://pjh456.github.io/dotfiles/>
  （`vite.config.ts` 中 `base: "/dotfiles/"`）。
- `ci.yml` 的快捷键任务会运行 `lua5.4 scripts/keybinds.lua --check`、
  `scripts/test-keybinds.lua`、`scripts/test-desktop.lua` 并导出配置包，确认配置层
  与文档表格没有被改坏。
- 单元测试覆盖数据校验、主题与桌面状态、绑定模型/提示/控制器、令牌映射、
  平面布局映射、视图模式解析/持久化等（`bun run test`）。

## 已知限制

- 桌面状态（时间、天气、电量、音量、亮度、工作区、勿扰、通知等）是前端模拟，
  不是宿主机实时状态，也不会真的启动 `foot`、Rofi 等程序。
- 浏览器通常无法拦截系统级 `Super`、`Alt+Tab` 等组合键；只有在全屏捕获与
  Keyboard Lock 被浏览器允许（安全上下文 + 用户手势）时才能捕获，否则请锁定
  修饰键或直接点击键帽。
- 键帽只渲染实拍键盘上的 80 个按键；配置中的 5 个 XF86 媒体绑定没有可见键帽，
  由物理媒体键码驱动 OSD/卡片（浏览器不一定把多媒体键传给页面）。平面视图同样
  不绘制媒体键。
- 3D 需要 WebGL；不可用、上下文丢失或初始化失败时会自动使用平面视图并给出
  提示，不会留下空白画布。初始直接处于平面视图时只依赖 DOM/SVG，不预加载 3D
  画布；3D 成功渲染过一次后，平面视图期间会保留隐藏且暂停的 Canvas 以便无卡顿
  切回。
- 3D 键盘按用户的实拍 75% 配列照片程序化建模，采用直立的较高俯视相机（无偏航、
  无视差），键帽字母/功能键为归一化处理；配色保持暖中性影棚质感，没有 RGB 灯效。
- 按键按物理键位（`event.code`）映射，不受键盘布局或输入法影响；输入法组合
  输入期间的按键会被忽略。
- 页面按固定 1600×1000 桌面舞台等比缩放，小屏会整体缩小并居中留边，不提供
  移动端专用布局（平面视图可用鼠标/触摸点击键帽）。
- 自托管字体是本地子集，只覆盖当前 Waybar 图标与页面文案用到的字形，新增
  图标/文案后需重新运行 `scripts/subset-font.py`。
