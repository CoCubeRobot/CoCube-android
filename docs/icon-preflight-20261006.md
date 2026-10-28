# ICON 真机前验证记录（2026-10-06）

对象：`codex/icon-android` 工作区，Debug APK `android/app/build/outputs/apk/debug/app-debug.apk`。这些测试不使用真实 CoCube。

## 已通过

| 验证 | 结果 |
| --- | --- |
| Node 自动测试 | 15 项通过，包括发送背压、异步失败、取消连接、关闭等待、监听清理和活动输入隔离 |
| 真实 Chrome 生产构建 | 模式切换、中文草稿恢复、活动导航、竖屏与触屏拖拽通过 |
| 模拟 Capacitor USB | 注册、选择、打开、读写、关闭、Unicode 保存通过 |
| 模拟 Capacitor BLE | 使用实际 BleClient 转换与调度；190 字节分成 63/63/63/1，随后独立 3 字节消息，顺序和内容正确 |
| 传输压力与异常 | 20 次 USB 重连无数据监听残留；BLE 发送失败被 drain 拒绝；扫描取消、USB 多设备选择取消及活动页 1000 条数据隔离通过 |
| Android 模拟器 | Android 10（API 29）、arm64、实际 APK、实际 Capacitor 原生桥接和 WebView |
| Android 系统文件窗口 | UTF-8 中文文件保存与重新打开内容一致；`.ubp` 扩展名保留；打开和保存取消均正常 |
| Android 应用交互 | ICON/普通模式切换，Home 后恢复，返回键关闭活动页并恢复编辑器，首次返回显示退出提示 |
| Gradle | assembleDebug、testDebugUnitTest 和 lintDebug 成功；Lint 0 错误、35 警告 |
| APK 检查 | 编辑器三个入口、ICON 模块、库资源以及 BLE/USB 所需权限存在 |

Lint 警告为资源/启动图标、旧存储权限、Manifest 元素顺序和多余 SDK 判断。没有为通过检查添加 Lint 屏蔽或基线。

## 本轮发现并修复

1. Android DocumentsUI 对 `text/plain` 自动追加 `.txt`，导致项目被保存为 `.ubp.txt`。改用 `application/octet-stream`，模拟器重新保存和读取确认 `.ubp` 保留、UTF-8 内容一致。
2. USB 广播注册的旧系统分支被 Lint 判定缺少导出标志。改用 `ContextCompat.registerReceiver(..., RECEIVER_NOT_EXPORTED)`；Lint 再次通过。
3. 关闭连接时等待设备选择结束，可能卡在 BLE 扫描或 USB 多设备选择。添加取消挂钩，先取消选择再等待关闭；自动及浏览器测试通过。
4. 活动页控制设备期间编辑器仍积累接收缓冲。暂停编辑器端字节入队，并独立向活动订阅者交付；1000 条消息压力测试通过。
5. 活动发送只返回“入队字节数”，可能忽略原生异步失败或队列容量。活动 facade 改成等待 drain，并补发部分接受的数据；失败会向调用者传播。
6. 旧 WASM USB 自动回退失败时没有释放已注册监听。回退前关闭失败的 USB 实例。

## 验证边界

Android 10 模拟器可以检查实际原生桥接、WebView 和系统文件窗口，但没有 USB 串口或 BLE 小车。真实 BLE 权限、连接吞吐、固件握手/下载/读回、执行高亮、运动停止和夹爪动作仍待真机验收。API 31+ 蓝牙权限及不同厂商 WebView、平板旋转和软键盘行为尚未覆盖。

复现浏览器压力测试：先启动 `npm run preview -- --host 127.0.0.1 --port 4173`，再运行 `NODE_PATH=/path/to/node_modules node test/browser/transport-stress.cjs`。可用 `COCUBE_TEST_URL` 指定其他服务地址。需要 Playwright 和本地 Chrome。
