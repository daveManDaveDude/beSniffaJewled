# Rotunda's Rush for Android TV on Windows

The Android edition uses the existing game and assets. It loads a self-contained page under a fixed local HTTPS origin in a system WebView. The activity handles the TV remote and gamepad, including both sticks. It allows HTTPS requests to the public game's score endpoint for the top score and leaderboard. After the player posts a score, the game keeps that entry up to date automatically. External navigation and local file access stay blocked. The WebView has no injected Java object. Android TV 12 (API 31) is the minimum. The APK contains Java bytecode and assets with no CPU-specific libraries.

The Android 12 test image with WebView 91 lost localStorage across a cold process restart. Since 8.0.3, the activity also stores the completed board and settings in private SharedPreferences. The other two records hold the announcer’s recent lines and the score details, including the last known leaderboard target. The private key for a game travels with the saved board. The activity accepts only these four records from the bundled play URL through an intercepted prompt. The game reads an existing WebView save when no native copy exists. Automatic benchmark runs use a different origin and cannot access play saves.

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

## Controller input

On Android, [Gamepad.java](src/Gamepad.java) and [PadState.java](src/PadState.java) combine key and motion events. [GameActivity.java](src/GameActivity.java) sends a fixed set of actions to [tv.js](tv.js). Cursor repeat stops on disconnect or focus loss. The TV handles Bluetooth pairing. [Pairing and controls](INSTALL.md#ps5-controller) explains how to test with a DualSense.

On the web, [gamepad.js](../src/gamepad.js) reads standard controllers. [controller.js](../src/controller.js) maps a right-stick flick to one swap and waits for the stick to return to centre. The TV wrapper skips this browser polling so each press reaches the game once. See the [reusable controller examples](https://github.com/daveManDaveDude/amazingSniffioSisters/blob/main/GAMEPAD-KIT.md) for other games.

## Test

The browser tests use Playwright with Chrome as in the main project. `node build.cjs --android --prepare-only` and `node tests/tv.cjs --preview` test the staged page without accessing a private key. For a signed release run the following.

```powershell
node --test tests/game.test.cjs tests/powers.test.cjs tests/brief.test.cjs tests/journey.test.cjs tests/scores.test.cjs
node tests/tv.cjs --screens
node tests/journey.cjs
node tests/records.cjs --screens
node tests/ending.cjs --screens
.\android\test-emulator.ps1 -Start
.\android\test-emulator.ps1 -Stop
```

After building the standalone HTML and site with `node build.cjs --site`, run `node tests/interaction.cjs` for simulated controller navigation, right-stick swaps, vibration and disconnects. Run `node tests/package.cjs` for offline play and `node tests/upgrade.cjs` for the update path. You can supply an older site’s dist directory as the last argument to the upgrade test.

The TV test extracts the HTML from the APK and runs offline at 720p, 1080p and the AE2’s 960 × 540 CSS viewport with device scale factor 2. The AE2 case checks the level flight, a two-wave cascade worth 860 points and restoration of the board and crew history.

The emulator script targets only the dedicated **PippaTV12** emulator on port 5584. It installs the APK, opens Settings with Back, cancels one reset and confirms a new game on the emulator. It then plays a turn, exits through the game menu and restarts the app. Run it without switches to repeat while that emulator is running. Inspect `android/build/emulator-*.png` for focus, the original board after cancellation, a level 1 board after confirmation and matching scores after reopening. Check the `emulator-controller-*.png` screenshots for the hint, guide, menu and Settings. Use a physical TV for sound and controller feel.

## Updating an existing TV

Build and test the release first. Follow [INSTALL.md](INSTALL.md) for the first installation and to enable debugging. For an already enrolled TV, supply its IPv4 address and the exact model displayed in About. Leave the game closed and the TV awake. For example, on the AE2 run

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\android\deploy.ps1 -Address (Read-Host 'AE2 IPv4 address') -ExpectedModel 'BRAVIA 4K AE2'
```

The script supports BRAVIA 4K AE2 and BRAVIA 4K VH2. It verifies the signed build, checks the exact model and skips a sleeping TV or an unknown power state. It refuses a downgrade or an update while the game is in the foreground. After updating in place, it checks the installed app identity and APK hash. An identical version is verified without reinstalling.

The default command leaves the game closed. Add `-Launch` only if you want a startup check. The script closes an ADB connection it created and leaves an existing connection alone. Turn off debugging when finished.

## TV rendering and performance

The optional [Jewels 3D Test](lab/Full-3D-vs-Hybrid.md) compares Full 3D and hybrid WebGL in a separate test package. The [earlier Canvas comparison](lab/README.md) covers the original 8.0.2 renderer.

Since 8.0.3, **Full 3D** draws all jewels with WebGL and overlays the emblems and effects. **Hybrid** draws selected and moving ordinary jewels with WebGL and the remaining tiles on Canvas. The TV keeps its 800 × 800 board, cached shadows, emblems and score lettering, debris limits and background pauses during cascades. Both editions remember the choice and use Canvas if WebGL is unavailable.

### Earlier Canvas measurements

On a BRAVIA 4K AE2 running Android TV 12, the same opening move cleared 31 jewels and then 14 more. A temporary test package used the seeded refill in `tests/tv.cjs`, leaving the player’s board alone. Measurements below combine three runs per version at normal motion, from the first animation callback after the swap until Hint became available again.

| Heavy cascade | 8.0.1 | 8.0.2 |
| --- | ---: | ---: |
| Animation callbacks per second | 10.4 | 48.0 |
| Mean time until ready for the next move | 4.54 s | 2.75 s |
| Intervals over 50 ms | 99 of 141 | 12 of 396 |

These are WebView `requestAnimationFrame` timings. The panel’s refresh rate, frames delivered by the compositor and remote latency are separate measurements. First use can still cause a pause. Performance on the VH2 has yet to be measured.
