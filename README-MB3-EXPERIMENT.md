# CoCube MicroBlocks 3 Alpha 实验（2026-10-28）

## 范围

- smallvm 与 Android 都使用本地分支 `codex/microblocks3-alpha-20261028`，通过独立 worktree 实验。
- 默认积木编程使用上游 JavaScript 编辑器，工具栏可以切换现有 ICON，两个项目分别保留。
- 本次只做 Android；不修改 iOS、NLD、cocube.fun 或 icon.cocube.fun。
- 独立网站：https://cocube-microblocks3-alpha.pages.dev/
- Android 调试包：`artifacts/CoCube-3-Test-1.9.3-mb3-alpha-20261028.apk`。
- 名称 CoCube 3 Test，包名 `com.cocuberobot.mb.mb3.debug`，版本 `1.9.3-mb3-alpha`，与正式应用分别安装。

## 上游来源

源码：https://codeberg.org/MicroBlocks/smallvm.git ，dev 提交 `be4ea2d32f1da9948f3b7c5b9ecda56641cd6fc0`。
这对应官方公布的 MicroBlocks 3.0 Alpha。版本文件仍写 IDE 2.5.12 / VM 421，尚不是正式 3.0 发布号。

smallvm worktree 在 `../../mb_official/smallvm_mobile-mb3-experiment`。
这是新 JavaScript 网页编辑器的源码快照接入，不是全量合并上游 GP 与固件。CoCube、外接模块、Sengo2 控制库保留当前应用版本。未给小车烧录新固件。

`src/mb3-alpha` 包含固定上游快照；`scripts/sync-mb3.mjs` 从 smallvm 实验 worktree 同步。可设置 `COCUBE_MB3_SOURCE` 指定其他来源。只有 Android 仓库时使用已提交快照构建。

## 已修复的触摸与整合问题

- 下拉菜单增加 pointerdown 关闭，解决“开心”选项打开后点击画布无法关闭。
- 只允许拖动弹窗标题，避免点击输入框、按钮或滑动列表时误拖窗口。
- 文件、库、提示与启动恢复窗口按可见屏幕适配，屏幕旋转时重新约束位置；加大移动端关闭按钮。
- 普通画布操作禁止隐藏输入控件抢键盘焦点，明确编辑数值时仍能输入。
- 撤销恢复视图时不记录伪编辑，保留重做；去掉重复历史快照，保护初始 CoCube 库。
- 新建项目重新加载默认 CoCube 库，取消新建保留原项目。
- ICON 加载完成、运动及夹爪积木出现后才结束切换遮罩。
- 两个编辑器使用现有 Android USB / BLE 实现，切换前关闭连接与旧消息循环。
- 切换按钮在工具栏正常布局中，中英西语随当前语言更新。
- 此快照没有 Boardie 生成运行文件，实验版隐藏 Boardie 入口。

## 验证

- Node 原有单元测试 37/37；Android assembleDebug、testDebugUnitTest、lintDebug 通过。
- 新编辑器中英西语、CoCube / 外接模块函数编译、ICON 往返、撤销重做、自动备份恢复、搜索通过。
- 740×360、853×394、1024×768 用触摸事件验证菜单关闭、语言滚动、设置、关于、图表、库列表、积木栏滚动、拖动、数值编辑、缩放、撤销重做、长按菜单关闭、项目浏览与 URL 取消、新建取消/确认。
- 单独验证启动恢复弹窗从竖屏切到横屏，按钮能点击、项目能恢复。
- USB 协议模拟 v421 与 v416，验证握手、连接状态、CoCube 编译/CRC 上传后运行、切换释放连接；v416 的更新提示选择取消，没有烧录。
- USB 设备取消、蓝牙模拟扫描两台设备、触摸选择和取消通过。
- ICON 用触摸回归验证步数选择、数字编辑、弹窗、清空、颜色矩阵、删除/多步撤回、长按拖动、误选中文字与隐藏键盘；桌面右键/选择行为保留原测试。
- 已安装到连接的 M332BF 手机，触摸复查“开心”下拉框、空白关闭、语言/设置/项目菜单、文件窗口关闭、完整 ICON 加载和返回，并检查截图。
- 线上独立网站的启动、库编译、三种语言、恢复、选择菜单和 ICON 往返验证通过。
- 原 smallvm 与 Android 工作目录的 git 状态及已修改文件 SHA-256 与实验前一致。

真实 CoCube 的运动、定位、ToF/DLight、外接模块和实际无线数据传输仍需连车测试。协议模拟不能代替硬件验证。固件烧录未测试。

## 运行

```sh
npm run build
npm test
npx vite preview --host 127.0.0.1 --port 4220
# 安装 Playwright 后运行下面的浏览器测试
node test/browser/microblocks3-smoke.cjs
node test/browser/microblocks3-touch.cjs
node test/browser/microblocks3-device.cjs
COCUBE_MOCK_VM=416 node test/browser/microblocks3-device.cjs
node test/browser/icon-touch-regression.cjs
# 使用 adb 为实验 App 的 WebView 转发调试端口后
COCUBE_CDP_URL=http://127.0.0.1:9233 node test/browser/microblocks3-android.cjs
```

浏览器测试支持 `COCUBE_TEST_URL`；本机默认 4220。真机测试需要手机保持亮屏，不会主动运行小车或烧录固件。

```sh
npx cap sync android
./android/gradlew -p android assembleDebug testDebugUnitTest lintDebug
npx wrangler pages deploy dist --project-name cocube-microblocks3-alpha --branch mb3-alpha
```

临时依赖 symlink 场景下，Capacitor 可能生成指向另一 worktree 的绝对相对路径；请保持 `android/capacitor.settings.gradle` 使用标准 `../node_modules` 路径。测试 APK SHA-256：`45156cbcf4b5f240ced0556e0ace6ddd7b1fa92da8e041aa4322bace2229cc65`。
