# CoCube Android 1.9.0 合并 ICON

实际项目：`CoCube-Android`，原应用 ID `com.cocuberobot.mb`，名称 CoCube。versionCode 24，versionName 1.9.0。

- 恢复原 WASM MicroBlocks 首页，启动默认进入 MicroBlocks；保留原 CoCube 库加载、USB/蓝牙和活动入口。
- 工具栏“编程方式”下拉菜单可切换 ICON；ICON Home 菜单提供 MicroBlocks 返回入口。按钮等画布已绘制后出现，首次 ICON 使用铺满屏幕的加载过渡。
- 同源 iframe 共用父页面 Capacitor 原生桥，保留各自编辑器和项目；往返释放当前连接。目标编辑器需要重新连接机器人。
- Android 原生窗口和输入法事件转发到 ICON；保留先前横屏摄像头避让、底栏下移及同步缩放。
- ICON 中未保留旧 JS 积木版切换选项；双向切换目标为原 MicroBlocks。
- Android 返回键和后台事件按当前编辑器处理，避免底层页面同时响应。

验证：30 项 Node 测试通过，Debug/Release 构建通过。M332BF Android 16 真机测试实际菜单双向切换、重复往返、原生 USB 设备查询和文件插件、语言标签即时变化、后台恢复、ICON 返回键关闭菜单。正式签名版覆盖安装后冷启动默认 MicroBlocks，截图已核对。保留已存在的 CoCube 和 ICON 项目；未连机器人测试真实通信。

签名 APK：`android/app/build/outputs/apk/release/CoCube-release-1.9.0-20261020-signed.apk`。

签名沿用 cocube 发布证书：`87b16a9d997d2a2f42b471fa2c063a5bc919d2350b5a7b0690210cc746350435`。
