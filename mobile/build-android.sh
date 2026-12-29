#!/usr/bin/env bash
set -euo pipefail
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:?Android SDK required}}"
tools=$(find "$SDK/build-tools" -mindepth 1 -maxdepth 1 -type d | grep -E '/[0-9]+\.[0-9]+\.[0-9]+$' | sort -V | tail -1)
platform="$SDK/platforms/android-35/android.jar"
test -f "$platform"
dir=build/android
mkdir -p "$dir"/{classes,dex,res/drawable-nodpi}
cp mobile/emblem.png "$dir/res/drawable-nodpi/"
"$tools/aapt2" compile --dir "$dir/res" -o "$dir/res.zip"
"$tools/aapt2" link -I "$platform" --manifest mobile/AndroidManifest.xml -A "$dir/assets" -o "$dir/base.apk" "$dir/res.zip"
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$platform" -d "$dir/classes" mobile/GameActivity.java
jar cf "$dir/game.jar" -C "$dir/classes" .
"$tools/d8" --min-api 26 --lib "$platform" --output "$dir/dex" "$dir/game.jar"
zip -qj "$dir/base.apk" "$dir/dex/classes.dex"
"$tools/zipalign" -f 4 "$dir/base.apk" "$dir/aligned.apk"
# A per-run test key stays on this runner and is never uploaded.
keydir=$(mktemp -d)
trap 'rm -f "$keydir/test.p12"; rmdir "$keydir"' EXIT
export APK_TEST_PASS=$(openssl rand -hex 24)
keytool -genkeypair -keystore "$keydir/test.p12" -storetype PKCS12 -alias test -storepass:env APK_TEST_PASS -keyalg RSA -keysize 2048 -validity 3650 -dname 'CN=BeforeTheSea Test'
apk=build/BeforeTheSea-test.apk
"$tools/apksigner" sign --ks "$keydir/test.p12" --ks-pass env:APK_TEST_PASS --out "$apk" "$dir/aligned.apk"
"$tools/apksigner" verify --verbose "$apk"
"$tools/zipalign" -c 4 "$apk"
unzip -p "$apk" assets/index.html | cmp - "$dir/assets/index.html"
sha256sum "$apk"
