# Hanbok for Android (Google Play)

The Play Store app is the website in a Trusted Web Activity (TWA): Chrome
shows hanbokstudy.com full screen with no browser bar. Nothing here holds app
code; Bubblewrap generates the Android project from `twa-manifest.json`, which
is built from the site's web manifest (`app/src/app/manifest.js`).

- Package name: `com.hanbokstudy.app` (can never change after the first upload)
- Opens `/home?source=twa`; the site counts those sessions on the admin App tab
- `/.well-known/assetlinks.json` (in `app/public`) must list the SHA-256
  fingerprint of the key Google signs the app with, or the app shows a
  browser bar

## Build (on a computer with Node 18+)

```
npm i -g @bubblewrap/cli
cd android
bubblewrap update        # generates the Android project from twa-manifest.json
bubblewrap build         # first run downloads a JDK and the Android SDK
```

The first `bubblewrap build` asks to create `android.keystore` (the upload
key). Keep that file and its passwords somewhere safe and out of git. The
`.gitignore` here keeps everything except this README and
`twa-manifest.json` out of the repo.

It produces `app-release-bundle.aab` (upload to Play) and
`app-release-signed.apk` (install on a phone or emulator to test).

`bubblewrap update` does not make the keystore. If `bubblewrap build` says
`android.keystore` is missing, make it once with:

```
keytool -genkeypair -v -keystore android.keystore -alias hanbok -keyalg RSA -keysize 2048 -validity 10000
```

Type the passwords only at the prompts, never in a chat or a file.

Notifications are on (`enableNotifications`), so the app can show the
site's web push reminders as Hanbok notifications (Chrome's notification
delegation), and Android 13+ asks the user for permission first.

## After the first upload

Play Console > your app > Test and release > App integrity > App signing:
copy the "SHA-256 certificate fingerprint" of the app signing key. Put it in
`app/public/.well-known/assetlinks.json`:

```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.hanbokstudy.app",
    "sha256_cert_fingerprints": ["AA:BB:..."]
  }
}]
```

Add the upload key's fingerprint too (from `keytool -list -v -keystore
android.keystore`) so sideloaded test builds also open without a browser bar.

## Updating the app

Most changes need no new upload: the app is the website. Rebuild only when
the name, icon, colors, start URL or shortcuts change. Bump `appVersionCode`
and `appVersionName` in `twa-manifest.json`, then `bubblewrap update` and
`bubblewrap build`.
