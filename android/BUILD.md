# Android TV development on Windows

The Android edition uses the existing game and assets. It loads a self-contained page under a fixed local HTTPS origin in a system WebView. The activity handles the D-pad, OK and Back. It has no network permission, external navigation or native JavaScript bridge. Android TV 12 (API 31) is the minimum. The APK contains Java bytecode and assets with no CPU-specific libraries.

## Toolchain

Run commands in PowerShell from the Git checkout containing `build.cjs`. The build uses Node.js 22, Windows PowerShell, a JDK and the Android command-line tools. It calls the SDK tools directly. No Gradle or Android Studio installation is necessary.

On a new 64-bit Windows PC with Node installed, run the following and read the [Android SDK terms](https://developer.android.com/studio/terms) when prompted.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\android\setup.ps1 -WithEmulator
```

The optional `-WithEmulator` adds the Android TV 12 x86 image and emulator. Setup installs Temurin JDK 17, Android SDK command-line tools 19, platform 35, build tools 35.0.0 and platform tools under `%LOCALAPPDATA%\beSinffaJewled\toolchain`. The emulator stores its test device under the current user's Android profile. There are no system-wide PATH changes. To use SDK commands in an interactive PowerShell session, run `. .\android\env.ps1` to activate the project tools for that session.

## Build a release

On the original signing PC the release key already exists. Run this command from the repository root.

```powershell
node build.cjs --android
```

This reuses the single-file game build, adds TV controls and layout, and packages only the game page, Android resources and application code. With Sharp available to Node it uses compact WebP artwork. Without Sharp it embeds PNGs. The command leaves the published site and tracked desktop HTML alone. To run the existing site build as well, supply both `--android` and `--site`.

The build uses aapt2, javac, D8, zipalign and [apksigner](https://developer.android.com/tools/apksigner). It verifies the signature and alignment before writing `android/build/beSinffaJewled-TV.apk` and its SHA-256 file. Follow the [TV installation guide](INSTALL.md).

**Updates** must retain the package ID and signing identity. Increase `android:versionCode` and update `android:versionName` in `android/AndroidManifest.xml` before the next release. Install over the existing copy. Keep the WebView origin and storage keys stable.

## Protect the signing identity

For an entirely new installation identity, `node build.cjs --android --init-key` generates a private release key only when neither key file exists. It creates a PKCS#12 store with alias `pippa-tv` and a random password protected by Windows DPAPI. Both live outside Git under `%LOCALAPPDATA%\beSinffaJewled\signing`. Keep them private. A new key cannot update an installation signed with the original key.

**Make a portable backup before replacing the PC or Windows profile.** Copying the DPAPI file alone is insufficient. With a private backup drive mounted, adjust the destination below and run this from the original Windows account. Java will prompt for a new backup password. Store that password separately. Keep the backup off the USB drive used to install the game.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\android\sign.ps1 -BackupTo E:\Private\PippaTV-backup.p12
```

The destination folder must exist and the file must be new. For migration, import the protected backup into a signing workflow using the original alias and compare its certificate fingerprint with a known good APK before releasing. [Android explains update signing](https://developer.android.com/google/play/app-updates).

## Test

The browser tests use Playwright with Chrome as in the main project. `node build.cjs --android --prepare-only` and `node tests/tv.cjs --preview` test the staged page without accessing a private key. For a signed release run the following.

```powershell
node --test tests/game.test.cjs tests/powers.test.cjs tests/brief.test.cjs
node tests/tv.cjs --screens
.\android\test-emulator.ps1 -Start
.\android\test-emulator.ps1 -Stop
```

The TV test extracts the HTML from the APK and runs offline at 720p and 1080p. The emulator script targets only the dedicated **PippaTV12** emulator on port 5584. It installs the APK, deals a fresh test board via Settings, sends Android key events, plays a turn and restarts the app. Run it without switches to repeat while that emulator is running. Inspect `android/build/emulator-*.png` for focus, the Settings menu and matching boards and scores before and after restart. Use a physical TV for sound and remote feel.
