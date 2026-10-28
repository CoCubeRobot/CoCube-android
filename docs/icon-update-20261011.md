# 2026-10-11 新版 ICON Android 接入与验证

来源：完整解压在项目上级 `MicroBlocks-ICON-beta-20261011164849/`。包内 1673 个校验项目通过，项目 `src/js-editor/` 与新包 `app/` 内容一致；原 CoCube Module、Servo、CoCube ICON 库未修改。

## 已完成

- 接入连接准备与独立 5×5 彩色点阵，积木栏 21 个积木。
- 使用新版核心的事务队列、函数 ID 保留、设备 CRC 确认、带标记 ping、停止/断线/换项目取消。移除 Android 层重复编译与上传逻辑。
- Android 原生 write 返回入队字节数，消息层进一步等待 drain 后开始设备确认计时，避免队列延迟被算成设备超时。
- 生命周期计时器通过 `window` 调用，避免把浏览器 API 作为普通对象方法调用引发 Illegal invocation。严格接收者检查覆盖连接及活动往返。
- 活动返回保留同一设备连接；仅下载过活动程序时恢复编辑器，恢复期间不提前显示 ready。活动页只保留原有返回按钮。
- 新准备界面和彩色画板加入语言适配；英文、西班牙语、日语与切回中文验证。其他新增文案缺少译文时回退英文。
- 手机首次默认画布积木 75%、积木栏 85%；保留已有缩放偏好。彩色画板小屏布局更紧凑，内部滚动可访问全部操作。
- Debug 通过 USB 安装在 M332BF；Release 用原发布密钥签名并验证，密码由钥匙串读取。

## 验证结果

- 项目 Node 测试 20 项通过：原生背压/关闭/取消/接收隔离、手势、键盘、准备状态与写入等待等。
- 新包源码测试 24 项通过（包含真实 Chrome 页面检查），彩色点阵、代码准备/读回及原 ICON 回归覆盖。
- `test/browser/device-readiness.cjs`：真实页面 + 实际 Capacitor USB 适配 + 模拟设备协议。确认 21 积木及依赖预写入、CRC 后才运行、积木栏音符和刚拖出的彩色积木立即执行、准备失败重试、活动替换程序后在原连接恢复。计时器用严格 this 检查，不再出现 Illegal invocation。
- 浏览器菜单/语言/触屏方向、模式草稿往返、USB/BLE 压力、键盘不误弹与避让、彩色画板涂色/涂满/擦除/保存重开通过。
- 手机 WebView 实际检查 21 积木、无多余右上返回、活动列表返回和彩色画板触摸。
- Gradle assembleDebug / assembleRelease / testDebugUnitTest / lintDebug 成功；Lint 0 错误，35 条既有资源/图标/存储权限等警告。

浏览器脚本使用 Playwright、本地 Chrome；`COCUBE_TEST_URL` 可指定 preview 地址，`NODE_PATH` 指向依赖目录。

## 明确延期

按用户要求，未连接真实 CoCube。USB/BLE 小车握手、Unknown chunk index 的实机消失、真实屏幕颜色/边缘、运动/夹爪停止、活动程序恢复需之后验证。PDF 中 Illegal invocation 的实际调用堆栈尚未从测试者设备取得；本次修复了已确认的 API 绑定风险并完成严格模拟验证，不宣称覆盖所有厂商 WebView。

夹爪关闭角度不调整，原 smallvm 固有行为不在本轮修改范围。足球/搬运活动代码和库保持原实现，只调整外层返回及语言入口。
