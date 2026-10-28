# Android Release 签名

沿用现有发布密钥 `../Android-key/cocube`、别名 `cocube`。签名密码存储在当前 Mac 的登录钥匙串，服务名称 `CoCube-Android-release-signing`，账户 `cocube`；仓库不保存密码。

构建最新网页和 APK 后运行：

```sh
npm run build
npx cap sync android
JAVA_HOME=$(/usr/libexec/java_home -v 21) ./android/gradlew -p android assembleRelease
npm run sign:android:release
```

脚本优先签名 `app-release-unsigned.apk`；Android Studio 已生成 `app-release.apk` 时也支持对该文件签名。默认输出 `android/app/build/outputs/apk/release/CoCube-ICON-release-signed.apk`，签名后自动验证并输出证书 SHA-256。

已确认发布证书 SHA-256：`87b16a9d997d2a2f42b471fa2c063a5bc919d2350b5a7b0690210cc746350435`。

之后在这台 Mac 无须再次提供密码。钥匙串锁定或系统要求授权时，先解锁或允许访问；迁移到其他 Mac 时需要重新保存凭据。不要在 shell 开启命令回显或把密码写入 Gradle/项目配置。
