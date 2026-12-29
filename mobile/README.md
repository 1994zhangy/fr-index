# 渡海之前 · 移动端测试

从 `mobile-build` 分支根目录运行 `python3 mobile/prepare.py`，使用根目录的五章 `index.html` 生成离线应用。仅移动端副本增加存档和游赏截图的系统文件导出功能。

- Android 8 及更高版本请使用较新的 Android System WebView。Linux 构建机需要 JDK 17、Android SDK Platform 35、Build Tools、zip 和 openssl，设置 ANDROID_HOME 后运行 `bash mobile/build-android.sh`。产物为 `build/BeforeTheSea-test.apk`。每次 CI 使用新的临时签名，覆盖安装可能失败。卸载旧版前请先导出存档。
- iOS 15 及更高版本请使用 `build/ios/BeforeTheSea.xcodeproj`。工程内置游戏文件，未包含开发者证书。连接设备后在 Xcode 选择个人开发团队和可用的应用标识进行签名。
- 以后可将 main 的新版 index.html 合并到本分支，触发 Mobile packages。请勿向 main 合并整个测试分支。

应用存档与浏览器分开。原网页玩家可在游戏「系统 → 存读档」中导出 JSON 后导入应用。
