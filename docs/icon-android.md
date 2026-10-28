# ICON Android 接入

默认首次启动进入 `icon.html`。`blocks.html` 使用同一套纯 JavaScript 核心与 ICON 扩展，启用普通积木布局；旧 WASM 入口已从打包中移除。选择的入口会被记住，两个 JS 模式各自保存草稿与缩放偏好。

## 源码与资源

交付包位于项目上级 `MicroBlocks-ICON-beta-20261011164849/`。`src/js-editor/` 保存交付包 `app/` 的静态资源，来源记录为其中的 `SOURCE-INFO.json`。ICON 基准提交是 `1de51f8cea8dbd0725ce2d968faa3828c96cca39`。2026-10-06 检查的 Codeberg `dev` 提交为 `a0af4d5cb045ba73ac34172a4119e83c804fc52e`，其 `snapBlocks/` 与 `chromeApp/webapp/` 和 ICON 基准相同；ICON 补丁在该提交上通过 `git apply --check`。

Android 接入代码放在 `jsEditorPlatform.js`、`jsEditorNativePort.js` 和 `jsEditorShell.js`，不修改交付包的核心文件。更新时以完整新交付快照替换 `src/js-editor/`，检查脚本顺序、依赖库和接口后重新构建。不要从 WASM 构建目录同步纯 JS 资源。

## 原生连接和文件

`SerialChannel` 将接收字节交给订阅者；没有 JS 订阅者时维持 GP 与旧功能页的接收路径。`SerialWriteQueue` 顺序执行异步原生写入，限制积压容量，返回实际接受的字节数。JS 编辑器继续使用原版 MicroBlocks 协议、消息队列及移动端 63 字节分包。USB 插件提供 DTR/RTS，BLE 写入也限制为 63 字节并等待原生操作完成。

模式切换保存草稿、停止设备、排空发送并关闭连接。活动页打开时暂停编辑器循环与同步，将接收数据交给活动页；返回后保留同一连接；活动实际下载了程序时，通过 CRC 同步恢复编辑器项目。打开 Android 项目文件和保存 UTF-8 文本通过 Storage Access Framework，不依赖网页下载链接。

普通 JS 上游还没有实现撤销/重做、剪贴板菜单、Boardie 和固件安装，相关菜单在两个 JS 入口中隐藏。导入普通项目保留其变量、函数和库；ICON 对没有专用图标的积木使用上游通用符号，不保证完整表达每个普通积木的含义，应在普通积木入口编辑这类项目。

## 构建和检查

```sh
npm test
npm run build
npx cap sync android
JAVA_HOME=$(/usr/libexec/java_home -v 21) ./android/gradlew -p android assembleDebug
```

`npm run build` 只构建两个 JS 编辑器入口与活动页面，不再同步或打包旧 WASM。Debug APK 在 `android/app/build/outputs/apk/debug/app-debug.apk`，仅供内测，未做发布签名。

Debug 使用独立包名 `com.cocuberobot.mb.icon.debug`，桌面名称为「CoCube ICON」，可以与正式版并存，不覆盖正式版数据。2026-10-07 已通过 USB 安装到 M332BF，并确认原生 WebView 打开 ICON、正常加载 21 个积木。

浏览器验收脚本需要 Playwright 和本地 Google Chrome。可使用已有安装，通过 `NODE_PATH` 指向依赖目录。先启动 `npm run preview -- --host 127.0.0.1 --port 4173`，再运行：

```sh
NODE_PATH=/path/to/node_modules node test/browser/flows.cjs
NODE_PATH=/path/to/node_modules node test/browser/native.cjs
NODE_PATH=/path/to/node_modules node test/browser/touch.cjs
```

`flows.cjs` 验证模式切换、中文草稿恢复、活动导航和竖屏；`touch.cjs` 用 Chrome DevTools 的触屏输入验证从积木库拖入画布；`native.cjs` 使用模拟 Capacitor 桥接验证 USB、接收、发送和 Unicode 保存，不能代替真实硬件验证。交付包的 21 项自动回归及完整 Chrome 页面检查也已执行通过。

## 实机待验收

2026-10-11 已通过 USB 连接 M332BF 并验证应用界面，尚未连接 CoCube 小车。需验证 USB 权限、多设备选择、拔插/重连，BLE 扫描取消、权限、下载吞吐和断线；文件打开/保存系统窗口、软键盘、返回键、旋转和后台恢复；CoCube 实际运动停止、夹爪、运行高亮与活动页控制权交接。完成这些后才能确认硬件兼容。

2026-10-07 移动端整改：项目菜单统一收纳语言、活动及家长设置；横滑积木库与向上取出分开判定；连接状态显示就绪前同步；单击运行等待依赖及 chunk 确认；活动返回复用原连接。运行错误诊断保存在 `MB_connection.platformErrors`，包含原始消息、固件版本与函数 ID。

2026-10-11：接入新版彩色点阵与每次连接准备；核心负责事务队列、CRC 确认和旧会话取消，Android 层只增加状态/诊断与原生写入 drain。生命周期计时器通过 window 调用，避免部分 WebView 的 Illegal invocation。新画板和准备提示接入统一语言适配。
