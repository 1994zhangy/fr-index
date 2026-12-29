from pathlib import Path
import json
import plistlib
import shutil

source = Path("mobile")
ios = Path("build/ios")
android = Path("build/android/assets")
project = ios / "BeforeTheSea.xcodeproj"
assets = ios / "Assets.xcassets"
icons = assets / "AppIcon.appiconset"
for folder in (android, project, icons):
    folder.mkdir(exist_ok=True, parents=True)

page = Path("index.html").read_text(encoding="utf-8")
for marker in ("chapter-05", "安装内置章节", "游戏仅支持横屏", "-webkit-touch-callout:none", "selectstart"):
    if marker not in page:
        raise ValueError(f"Missing game content: {marker}")
bridge = (source / "export.js").read_text(encoding="utf-8")
page = page.replace("</head>", "<script>" + bridge + "</script></head>", 1)
assert page.count(bridge) == 1
for folder in (ios, android):
    (folder / "index.html").write_text(page, encoding="utf-8")

shutil.copyfile(source / "Game.swift", ios / "Game.swift")
shutil.copyfile(source / "project.pbxproj", project / "project.pbxproj")
shutil.copyfile(source / "AppIcon.png", icons / "AppIcon.png")
info = {"author": "xcode", "version": 1}
(assets / "Contents.json").write_text(json.dumps({"info":info}))
(icons / "Contents.json").write_text(json.dumps({
    "info": info,
    "images": [{"filename": "AppIcon.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"}]
}))
landscape = ["UIInterfaceOrientationLandscapeLeft", "UIInterfaceOrientationLandscapeRight"]
(ios / "Info.plist").write_bytes(plistlib.dumps({
    "CFBundleDevelopmentRegion": "zh-Hans",
    "CFBundleDisplayName": "渡海之前",
    "CFBundleExecutable": "$(EXECUTABLE_NAME)",
    "CFBundleIdentifier": "$(PRODUCT_BUNDLE_IDENTIFIER)",
    "CFBundleInfoDictionaryVersion": "6.0",
    "CFBundleName": "$(PRODUCT_NAME)",
    "CFBundlePackageType": "APPL",
    "CFBundleShortVersionString": "1.0",
    "CFBundleVersion": "1",
    "LSRequiresIPhoneOS": True,
    "UILaunchScreen": {},
    "UIRequiresFullScreen": True,
    "UIStatusBarHidden": True,
    "UISupportedInterfaceOrientations": landscape,
    "UISupportedInterfaceOrientations~ipad": landscape
}))
(ios / "README.md").write_text("""# 渡海之前 · 五章人界版

解压完整目录，使用 Xcode 15 或更高版本打开 BeforeTheSea.xcodeproj。工程内置五章资源，无需安装依赖。
在 BeforeTheSea target 的 Signing & Capabilities 中选择自己的 Team 并使用可用的 Bundle Identifier。
连接 iOS 15 或更新的 iPhone 或 iPad，选择设备后点击 Run。此工程没有附带签名证书或 IPA。

应用内存档与 Safari 分开保存。请在「系统 → 存读档」中导出原存档，再在应用中导入。
""", encoding="utf-8")
