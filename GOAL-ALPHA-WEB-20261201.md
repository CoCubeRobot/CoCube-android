# Alpha Web 更新与验收

目标：更新独立 MicroBlocks 3 Alpha Web，参考既有移动端故障补充网页自动回归。地图和 AI 本轮仅在 Web 保留、验证，暂不同步手机。正式网站、Android/iOS、固件不更新。

## 清单

- [x] 确认实验项目与部署站点，固定上游 `c8e7fb88b2c8d1760fa862e93a59427d71bb7404`（3.0.2-pilot）。
- [x] 同步 JavaScript 引擎、UI、翻译、CoCube 2.24 与六个例程，保留外接模块与 Sengo2。
- [x] 为 42 个引擎/UI 文件记录哈希，验证快照一致；原有 11 个 GP/Boardie 运行时文件与原提交哈希一致。
- [x] 移除与新版上游重叠的触摸处理，保留取消拖拽时清理积木副本。
- [x] 修复网页小屏横向地图面板：长错误内容不再遮住“地图设置”。
- [x] 增加首次数字编辑、重复编辑、历史恢复后编译器归属、四种语言切换、文件取消/UTF-8 往返、PNG 实际图像与嵌入代码回归。
- [x] 增加 CRC 204/205/255 项、分片后续 ping、255 个合法 chunk ID、函数按需编译/ID 回收测试。
- [x] 增加冷/热刷新哈希检查，检查没有旧 Service Worker 控制实验站。
- [x] 汇总为 `npm run test:alpha:web`，每项保存退出状态与日志，失败不隐藏。
- [x] 最终全套脚本通过，打开截图检查。

最终本地结果：63 项 Node 测试、16 组浏览器回归全部通过，构建与素材校验通过。报告：`artifacts/alpha-web-20261201-final/results.json`；截图已逐张检查库窗口、地图设置及桌面/小屏编辑器。
- [x] 仅部署 `cocube-microblocks3-alpha`，核对线上文件哈希与切换效果。

## 验证界限

浏览器测试覆盖桌面、平板尺寸与模拟触摸视口；这不是手机 App 测试。连接协议测试使用模拟 WebSerial/WebBluetooth 端口；AI 测试执行已打包的真实 Boardie WASM 与实际本地识别模型，摄像头管线使用 Chromium 媒体设备接口和预录制画面。没有操作小车，没有烧录固件，没有构建或安装移动端。

首轮完整报告保留在 `artifacts/alpha-web-20261201/`。发现的旧测试偏差已逐项修正：新版弹窗类名、URL 入口移入文件浏览器的 Cloud、恢复提示按固定测试语言点击、菜单关闭坐标避开实际菜单、摄像头任务结束判断从真实 start 消息之后计数（上传已有 chunk 会先发送 taskDone）。最终报告单独保存，首轮失败记录不覆盖。

上游 UBL/翻译/versions 的原有行尾空格和空行按源码保留，避免为格式化改变引擎快照或库内容。

## 已部署

- Alpha 地址：https://cocube-microblocks3-alpha.pages.dev/
- 本次部署：https://4e3b8842.cocube-microblocks3-alpha.pages.dev/（独立实验项目的 `mb3-alpha` 分支）。
- 线上 59 个 HTML、打包脚本、引擎/UI、CoCube/Module/Sengo2 文件与验收的 dist 哈希一致，记录在 `artifacts/alpha-web-20261201-final/live-assets.json`。未哈希引擎脚本响应为 `public, max-age=0, must-revalidate`。
- 线上再次通过三种语言的默认编辑器、依赖编译、历史恢复、MicroBlocks ↔ ICON 往返和冷/热刷新检查。截图：`live-desktop.png`、`live-web-small-screen.png`。
- 代码提交 `dd78c0d` 已推送仓库的独立实验分支；本轮提交没有 Android/iOS 代码或真机安装。源码快照 worktree 本地提交：`9781dc587`。
