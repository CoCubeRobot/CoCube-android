# CoCube MicroBlocks 3 Alpha 实验

当前更新：2026-12-01，**仅独立 Alpha Web**。地图与 AI 暂不同步到手机；不构建、安装或发布 Android/iOS。下文十月的 Android 说明保留作历史记录。

- 编辑器：上游 `dev` 提交 `c8e7fb88b2c8d1760fa862e93a59427d71bb7404`，IDE `3.0.2-pilot`。
- CoCube 库更新至 2.24，六个配套例程同步；外接模块/Sengo2 保留。
- GP 运行时保留原版本；追加的固件更新已将经典 CoCube 与 Boardie 同步为 VM 427，CoCube-Assets 保持已验证的 1.0.9。
- 全套网页测试：`npm run test:alpha:web`。自动构建、启动本地预览，运行 Node 测试和浏览器回归，输出 `artifacts/alpha-web-*/results.json` 及逐项日志、截图。
- `mobile-gestures`/`touch` 是浏览器模拟触摸，`device`/`map-device` 使用模拟 WebSerial/WebBluetooth；都不会操作真机。AI 使用实际打包的 Boardie WASM 和本地模型。
- 编辑器更新工具：`python3 scripts/update-mb3-upstream.py --revision <提交>`，再 `npm run build`。引擎/UI 文件哈希保存在 `SOURCE-INFO.json`，用于防止新旧快照混用。
- 本轮清单和验证范围：[GOAL-ALPHA-WEB-20261201.md](GOAL-ALPHA-WEB-20261201.md)。

## 范围

- smallvm 与 Android 都使用本地分支 `codex/microblocks3-alpha-20261028`，通过独立 worktree 实验。
- 默认积木编程使用上游 JavaScript 编辑器，工具栏可以切换现有 ICON，两个项目分别保留。
- 十月的接入实验仅做 Android；本轮十二月更新仅做独立 Web，不修改 iOS、NLD、cocube.fun 或 icon.cocube.fun。
- 独立网站：https://cocube-microblocks3-alpha.pages.dev/
- Android 调试包：`artifacts/CoCube-3-Test-1.9.3-mb3-alpha-20261101.apk`。
- 名称 CoCube 3 Test，包名 `com.cocuberobot.mb.mb3.debug`，版本 `1.9.3-mb3-alpha`，与正式应用分别安装。

## 上游来源

源码：https://codeberg.org/MicroBlocks/smallvm.git ，首次导入 dev 提交 `be4ea2d32f1da9948f3b7c5b9ecda56641cd6fc0`，2026-11-01 已同步编辑器/库/翻译资源至 `4b0f1e741cb72e18c5fefb37d5ee556ea60f631c`。
上述十一月快照对应 MicroBlocks 3.0 Alpha，当时版本文件为 IDE 2.5.12 / VM 421。十二月已更新到页首注明的 3.0.2-pilot 快照。

smallvm worktree 在 `../../mb_official/smallvm_mobile-mb3-experiment`。
这是新 JavaScript 网页编辑器的源码快照接入，不是全量合并上游 GP 与固件。本轮 CoCube 库为 2.24，外接模块、Sengo2 控制库保留原版本。未给小车烧录新固件。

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
- Web 已恢复原生 Boardie 入口，使用项目内置的真实 WASM VM411。物理连接仍保留固件版本检查；Boardie 随网页构建更新。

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

### 地图与 AI 网页实验（2026-11-01）

本次先交付网页端，手机验证与新版 APK 留待后续。顶部工具栏右侧，图表与连接按钮之间，分别点击“地图”或“AI 识别”。桌面使用右侧面板，窄屏可以关闭面板返回积木。

- **地图**：导入本地 PNG/JPEG/WebP；设置地图实际宽高，默认300×200，与现有 CoCube 定位坐标使用同一单位。图片和尺寸随 `.ubp` 一起保存，支持撤销/重做。
- **定位同步**：连接 CoCube 后点击“同步小车”；复用现有坐标、朝向和在垫状态，不修改固件。只运行单车定位上报任务，不启动用户的运动程序。失去定位或断连后不继续显示旧位置。
- **AI 识别**：选择手势或身体姿态，再点击“开启摄像头”；浏览器首次需要允许摄像头。使用 Snap 官方 edge AI 相同的 MediaPipe0.10.3、Gesture Recognizer 和 Pose Landmarker Lite。模型与WASM由本实验站提供，无额外在线模型下载，摄像头画面不上传。
- **AI 积木**：点击“添加 AI 积木”，可读取识别是否有效、手势、手心/指尖坐标与方向、身体关键点与举手状态；坐标范围0–100，方向范围0–359°。与控制分类原有的“当…条件满足”帽子组合，例如“当手势是竖拇指”。连车后使用原有运行按钮启动自己搭好的条件脚本，摄像头预览不会启动运动程序。识别需要网页保持打开；关闭摄像头或数据过期后有效状态为假，缺失坐标为−1。
- **边看边编程**：窄屏点击“查看积木”保留识别，工具栏绿色AI按钮可返回预览；点击面板“关闭”、停止按钮或切后台会停止摄像头。切换语言保留正在运行的识别。

通信层通过模拟VM421/416验证，不清空原有变量、不启动无关脚本，传文件/编译时暂停AI数据写入；真实小车的位置与AI控制运动仍需连车验收。Web 使用浏览器原有USB/BLE能力，Android不在此次网页交付范围内。

当前新功能提供中英西语。本站随包提供约35MB识别资源，首次开启按需加载所选模型和匹配的WASM后端；支持Worker与摄像头的现代Chrome/Edge为首轮验证浏览器。

本轮核心与适配单元测试41/41（两项对照正式smallvm实时WASM的旧测试单独排除，实验WASM已按冻结基线验证未变）；地图导入/取消、项目往返、撤销重做、真实模型样例推理、语言切换、连续推理中触摸、相机流关闭、原有菜单/长按/键盘/ICON往返均已验证，并实际查看截图。

```sh
npm run build
npm test
npx vite preview --host 127.0.0.1 --port 4220
# 安装 Playwright 后运行下面的浏览器测试
node test/browser/microblocks3-smoke.cjs
node test/browser/microblocks3-touch.cjs
node test/browser/microblocks3-map.cjs
node test/browser/microblocks3-map-device.cjs
node test/browser/microblocks3-vision.cjs
# Chromium摄像头管线 + 实际WASM VM执行；需要ffmpeg和artifacts/map-ai-qa/thumb_up.jpg
node test/browser/microblocks3-camera-vm.cjs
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

## 2026-11-01 更新与验证

- 同步上游 8 个编辑器 JS 文件、随机数/音阶/Planet X/ED1 库以及英文翻译/模板；ED1 改名同步资源索引。
- 保留 CoCube 默认库、撤销恢复、ICON 切换及 Android USB/BLE。MicroBlocks 长按菜单保留；积木栏从积木上开始上下滑动可滚动，右斜拖动仍拖出积木。
- 数值直接在原积木内编辑，仅默认打开系统数字键盘；普通文字使用文字键盘，没有额外数字弹窗。
- 新增上游回归：颜色参数重建和序列化、触摸拖动自定义定义到库、新建/打开后清除旧自动恢复记录。协议模拟验证添加变量不发送 clearVarsMsg、原变量编号不变，删除变量仍完整同步。
- Node 37/37；Android assembleDebug、testDebugUnitTest、lintDebug；三种屏幕尺寸触摸、横竖屏手势、自动恢复、三种语言/ICON 往返通过。VM 421/416 用协议模拟测试，未执行固件烧录。
- 本次构建后 ADB 未检测到手机，最新上游版本真机安装待重新连接；先前触摸和数字键盘修改已做真机验证。新构建不等于已完成连车测试。

新增回归可运行：

```sh
COCUBE_TEST_URL=http://127.0.0.1:4242 node test/browser/microblocks3-upstream.cjs
COCUBE_TEST_URL=http://127.0.0.1:4242 node test/browser/microblocks3-mobile-gestures.cjs
```

## 摄像头识别后关闭修复（2026-11-01）

新增AI和地图库中的 `while` 被MB3编译器跳过，导致辅助任务立即结束；旧事件处理随后停止摄像头。现改用编译器支持的 `repeatUntil`，任务结束清零有效状态、保留预览并允许重新建立辅助任务，主动关闭仍释放摄像头。

新增浏览器摄像头管线与真实Boardie WASM VM411执行回归，检查持续识别、手移出再返回、三个AI读取积木的实际返回值、任务停止后的无效状态和恢复。摄像头输入为本地测试画面，串口为虚拟适配器；Boardie的测试消息调度改为1ms，避免显示用60Hz循环积压串口消息。未使用物理摄像头或真实小车，不申请系统录屏权限。


## AI 网页扩展（2026-11-01，本轮只发布实验 Web）

顶部工具栏 → AI 识别。选择手势、身体姿态、人脸或物体，再开启摄像头。预览无需小车；积木读取识别结果需要连接 CoCube。模型和 WASM 随站点提供，推理在浏览器本地完成。

- 人脸提供检测状态、数量与第一个结果的位置/大小；不识别身份或表情。
- 物体支持人、猫、狗、瓶子、杯子、球、书、椅子、汽车、自行车、苹果、香蕉。同类多个目标取置信度最高的一个。位置范围 0–100，缺失为 −1。
- 手势与身体保留原有状态/坐标积木。沿用 MicroBlocks 原生条件帽子；条件一直满足时会重复运行。示例“执行一次”完成后用原生“停止此任务”结束，重新启动才能再次执行。
- “示例”提供执行一次、持续判断、查看位置变化；添加后保留用户积木，不自动运行，并自动滚动到新积木。位置示例在检测到手/身体时工作，无需竖拇指/举手。
- AI 与地图的内部服务不再自动插入画布；旧版 1.0 库升级保留变量编号与用户积木。仍不启动运动、不清空小车变量。
- 弹窗支持关闭按钮、点击外部和 Esc；横屏三列、竖屏单列，沿用原生 FloatingWindow 与中英西翻译。

人脸使用 BlazeFace short-range float16；物体使用 EfficientDet Lite0 float16 CPU。实测 int8 GPU 没有有效输出、int8 CPU 把测试中的狗错认成猫，故本轮不采用 int8。识别准确率与速度仍取决于摄像头、光照和电脑性能。

新增验证命令：

```sh
COCUBE_TEST_URL=http://127.0.0.1:4247 node test/browser/microblocks3-ai-expanded.cjs
```

此测试实际运行四种模型，并通过虚拟 WebSerial 把字节交给真实 Boardie WASM VM411，检查积木返回值、条件执行与结果失效；不伪造 VM 回复。另用 `microblocks3-camera-vm.cjs` 验证 Chromium 原生摄像头管线。输入为官方测试图片/生成视频，尚未验证物理摄像头或真实 CoCube 运动。

测试图片放在忽略目录 `artifacts/map-ai-qa/`：`thumb_up.jpg`、`pose.jpg`、`face.jpg`、`objects.jpg`，分别来自 `https://storage.googleapis.com/mediapipe-assets/thumb_up.jpg`、`pose.jpg`、`portrait.jpg`、`cats_and_dogs.jpg`。摄像头管线测试额外需要 ffmpeg。浏览器回归覆盖三种屏幕尺寸、中英西、深色模式、权限拒绝、关闭释放、旧版库升级；截图仅用 Playwright，未使用系统录屏。

本轮验收：核心 Node 回归 36/36、地图服务/旧库升级、原生摄像头管线与真实 VM、四模型扩展回归全部通过；实际查看中英西小屏横竖屏、目标框和深色截图。语言切换检查包含物体判断/位置下拉参数保留，示例添加检查包含自动滚动可见。测试浏览器未发现页面异常、未知操作码、chunk 错误或跨站模型请求。

## 2026-11-02：AI 示例修正与执行测试

本轮只更新 MicroBlocks 3 实验 Web。问题实测记录见 `AI-EXAMPLES-AUDIT-20261102.md`；修正清单见 `TODO-AI-EXAMPLES-20261102.md`。之前的验收没有覆盖原示例的全部屏幕状态，本轮补上。

- “执行一次”显示笑脸 350 ms 后清屏，并停止此任务；高亮按原生结束逻辑消失。重新点击积木或开始按钮可再执行一轮。
- “持续判断”只在检测状态改变时画笑脸／哭脸；摄像头关闭或数据失效时清屏。新增模式可用积木，避免不活动的模式抢屏。
- 同一模式的屏幕程序共享屏幕，示例明确提示一次运行一个；不自动删除、停止用户其他程序。
- 人脸示例只检测人脸，不判断表情或身份。物体示例可以选择 12 类目标。人脸和物体需连续检测 200 ms 才确认，丢失立即失效；位置取当前帧。
- 位置示例产生数据后打开原生图表，缺失样本留空并断线，不绘制无效手腕坐标。按完整积木堆边界排列示例。
- 模拟板默认避开积木栏和 AI 操作按钮，并位于菜单／弹窗下方。小屏打开地图／AI 面板时暂时隐藏，回画布后恢复；隐藏期间 VM 继续工作。
- Boardie 使用原生 iframe 连接及默认 VM 调度。添加 AI 库等待初始代码下载完成；虚拟端口使用带标记的 ping 确认排空。没有修改 VM 二进制。

需要 Node 20+ 和本机 Chrome；摄像头管线测试还需要 ffmpeg。开发依赖包含固定版本 Playwright。先运行 `npm run build`，再保持 `npm run preview -- --host 127.0.0.1 --port 4247` 开启；另一个终端运行：

```sh
npm run test:ai
```

命令先下载／校验官方测试图片，再依次执行：

| 命令 | 检查 |
| --- | --- |
| `npm run test:ai:vm` | 原生 Boardie：四模式 × 三类生成示例，真实屏幕像素、重复触发、失效清屏、模式隔离、图表恢复、排列、关闭再打开 |
| `npm run test:ai:models` | 四个真实本地模型，虚拟串口接真实 VM，检测／丢失／恢复和积木读取 |
| `npm run test:ai:boardie-models` | 四个真实模型接原生 Boardie，保留默认 VM 调度 |
| `npm run test:ai:ui` | 四模式 × 中英西／三种尺寸，触摸关闭、外部点击、滚动、物体选择及生成参数 |
| `npm run test:ai:camera` | Chromium 原生 getUserMedia 管线，手势丢失／恢复、真实 VM 看门狗及摄像头释放 |

截图保存在 `artifacts/map-ai-qa/`，没有申请系统录屏权限。执行测试的传感器样本是明确的输入夹具，VM 回执和屏幕输出由真实 WASM VM 生成。摄像头输入为官方图片或本地生成视频，未验证物理摄像头或真实 CoCube 运动。Boardie 是可拖动的桌面模拟板，不模拟小车运动、定位垫、夹爪或 ToF 等实体传感器。


## AI 反馈更新（2026-11-04，仅实验 Web）

- 修复语言切换重建项目时 AI 变量地址改变、后台函数编译入口丢失的问题；串行执行语言重建和地图/AI 后台任务准备。
- 浏览器 BLE 在连接各阶段和发送途中断开时清理状态；通信轮询也处理已断开的端口，避免界面保留旧连接状态。错误提示适配中英西语。
- 没有显式等待的、直接使用 AI 积木的永久循环增加 10ms 轮询间隔。普通循环及已有顶层等待的循环保持原编译行为。此为网页编译层调整，不修改固件。
- AI 库升级到1.3：手势/身体/人脸/物体四组有标题；手和身体检测积木各归其组。新增六个帽子入口（手、手势、身体、举手、人脸、物体），保持识别状态只执行一次，解除后再次识别可重触发。帽子在实验编辑器中编译为已有 VM 的条件任务，无需新固件指令；当前 `.ubp` 的新帽子需使用本实验编辑器。
- 标准地图提供迷宫、赛道、足球，裁切到印刷坐标网格0–300/0–200；选择后图片嵌入项目。自定义图片导入和尺寸设置继续提供。
- 切 ICON 前停止相机流/Worker、关闭地图/AI 面板和清理编辑器结果浮层；两个项目仍各自保留。没有安装反馈者的浏览器插件，插件注入的内容未独立复现。
- CoCube 兼容固件（版本>=300）的首次连接不自动请求版本文件或弹出升级提示。手动固件更新入口和原有过旧固件判断保留。
- 构建版中 CoCube、外接模块、LED Display、8 Bit Graphics 依赖核对通过。没有处理丢定位，也没有更新正式 Web、Android、iOS、NLD 或固件。

本轮验证：27项相关 Node 测试、四模式十二个真实VM示例、六帽子边沿触发/再触发、无等待绘屏循环通信响应、中文/英文/西语连续切换、四种真实模型、本地摄像头管线+VM、相机运行中 ICON 切换，以及桌面/横屏/竖屏触摸和截图。
本机没有连接 CoCube；真实 USB/BLE 长时间运行、实际地图坐标仍待连车复测。

```sh
node --test test/mb3-map.test.mjs test/mb3-vision.test.mjs test/mb3-browser-ble.test.mjs test/js-editor-native.test.mjs
node test/browser/microblocks3-ai-feedback.cjs
node test/browser/microblocks3-feedback-ui.cjs
node test/browser/microblocks3-vision.cjs
npm run test:ai:vm
npm run test:ai:models
npm run test:ai:ui
npm run test:ai:camera
```
