# Only the dedicated local AVD is eligible. Never target a physical TV.
[CmdletBinding()]
param([switch]$Start,[switch]$Stop)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\env.ps1"
$serial = 'emulator-5584'
$app = 'uk.co.davemandave.besinffajewled.tv'
$build = Join-Path $PSScriptRoot 'build'
if ($Start) {
    if (!(Test-Path -LiteralPath "$env:USERPROFILE\.android\avd\PippaTV12.ini")) {
        'no' | avdmanager.bat create avd -n PippaTV12 -k 'system-images;android-31;android-tv;x86' -d tv_1080p
        if ($LASTEXITCODE -ne 0) { throw 'AVD creation failed' }
    }
    $options = '-avd PippaTV12 -port 5584 -no-window -no-audio -no-snapshot -no-boot-anim -gpu swiftshader_indirect -no-metrics'
    $emulator = Start-Process -FilePath "$env:ANDROID_HOME\emulator\emulator.exe" -ArgumentList $options -WindowStyle Hidden -PassThru -RedirectStandardOutput "$build\emulator.log" -RedirectStandardError "$build\emulator-errors.log"
    $ready = $false
    for ($i=0; $i -lt 75; $i++) {
        Start-Sleep -Seconds 2
        if ($emulator.HasExited) { throw 'Emulator failed to start. Check build/emulator.log.' }
        # Windows PowerShell can treat adb's early "device offline" stderr
        # as a terminating error, even with redirection. Wait for transport.
        if (!(adb.exe devices | Select-String "^$serial\s+device\s*$")) { continue }
        if ((adb.exe -s $serial shell getprop sys.boot_completed) -eq '1') {
            $ready = $true
            break
        }
    }
    if (!$ready) { throw 'Timed out waiting for the Android TV emulator to finish booting.' }
}
if ((adb.exe -s $serial emu avd name | Select-Object -First 1).Trim() -ne 'PippaTV12') { throw 'Expected the PippaTV12 emulator on port 5584' }
if ($Stop) { adb.exe -s $serial emu kill; exit $LASTEXITCODE }
function Save-EmulatorScreen([string]$Name) {
    adb.exe -s $serial shell screencap -p /data/local/tmp/pippa.png
    adb.exe -s $serial pull /data/local/tmp/pippa.png "$build\emulator-$Name.png"
    if ($LASTEXITCODE -ne 0) { throw 'Screenshot failed' }
}
function Open-TestGame {
    adb.exe -s $serial shell am start -W -n "$app/.GameActivity"
    if ($LASTEXITCODE -ne 0) { throw 'Launch failed' }
    Start-Sleep -Seconds 10
}
function Test-GameLog {
    $gamePid = adb.exe -s $serial shell pidof $app
    if (!$gamePid) { throw 'Game process stopped unexpectedly' }
    $errors = adb.exe -s $serial logcat -d "--pid=$gamePid" -s PippaTV:E AndroidRuntime:E
    if ($errors) { throw ($errors | Select-Object -Last 6 | Out-String) }
}
function Close-TestGame {
    # Back opens the game menu on Settings. Up wraps through Close and
    # Back to game to reach Exit game. Only OK on Exit finishes the Activity.
    adb.exe -s $serial shell input keyevent 4 19 19 19 23
    Start-Sleep -Seconds 4
    if (adb.exe -s $serial shell dumpsys activity activities | Select-String "mResumedActivity.*$app/.GameActivity") {
        throw 'Exit game did not close the emulator Activity.'
    }
}
adb.exe -s $serial shell dumpsys webviewupdate | Select-String 'Current WebView package'
adb.exe -s $serial install -r "$build\beSinffaJewled-TV.apk"
if ($LASTEXITCODE -ne 0) { throw 'APK install failed' }
Open-TestGame
Save-EmulatorScreen start
Test-GameLog
# Check the horizontal buttons from Hint to the wand and down to the gear.
adb.exe -s $serial shell input keyevent 21 22 20
Start-Sleep -Seconds 1
Save-EmulatorScreen controls
# Return to the board, move away from its edge and use Back for the menu.
adb.exe -s $serial shell input keyevent 4 22 22 20 4
Start-Sleep -Seconds 3
Save-EmulatorScreen menu
adb.exe -s $serial shell input keyevent 23
Start-Sleep -Seconds 2
Save-EmulatorScreen settings
# Check both help pages and then return to Settings in the game menu.
adb.exe -s $serial shell input keyevent 4 20 20 20 20 20 23
Start-Sleep -Seconds 2
Save-EmulatorScreen guide
adb.exe -s $serial shell input keyevent 20 20 20 20 20 23
Start-Sleep -Seconds 2
Save-EmulatorScreen gallery
adb.exe -s $serial shell input keyevent 4 4 19 19 19 19 19 23
Start-Sleep -Seconds 1
# Return to the menu. Down selects New game. The first OK opens the
# confirmation and a second OK on Keep playing must leave the save intact.
adb.exe -s $serial shell input keyevent 4 20 23
Start-Sleep -Seconds 1
Save-EmulatorScreen confirm
adb.exe -s $serial shell input keyevent 23
Start-Sleep -Seconds 1
Save-EmulatorScreen cancelled
# Reset only this dedicated AVD using the same sequence as a player.
adb.exe -s $serial shell input keyevent 4 20 23 19 23
Start-Sleep -Seconds 1
Save-EmulatorScreen fresh
# Hint starts on the upper or left member of a random legal pair.
# Try right, then request a hint again and try down. If the first move
# failed the same hint returns, so at least one attempt must score.
adb.exe -s $serial shell input keyevent 21 23 23 22
Start-Sleep -Seconds 2
Save-EmulatorScreen select
adb.exe -s $serial shell input keyevent 23
Start-Sleep -Seconds 18
adb.exe -s $serial shell input keyevent 82 20 20 20 20 23 23 20 23
Start-Sleep -Seconds 18
Save-EmulatorScreen played
Test-GameLog
# Leave through the remote so WebView can flush the completed turn before
# the process is killed. Check both the activity and a cold process restart.
Close-TestGame
Open-TestGame
Save-EmulatorScreen reopened
Test-GameLog
Close-TestGame
adb.exe -s $serial shell am force-stop $app
Open-TestGame
Save-EmulatorScreen resume
Test-GameLog
adb.exe -s $serial shell input gamepad keyevent 99
Start-Sleep -Seconds 1
Save-EmulatorScreen controller-hint
adb.exe -s $serial shell input gamepad keyevent 97
adb.exe -s $serial shell input gamepad keyevent 109
Start-Sleep -Seconds 1
Save-EmulatorScreen controller-guide
adb.exe -s $serial shell input gamepad keyevent 97
Start-Sleep -Milliseconds 850
Save-EmulatorScreen controller-back
adb.exe -s $serial shell input gamepad keyevent 108
Start-Sleep -Seconds 2
Save-EmulatorScreen controller-menu
adb.exe -s $serial shell input gamepad keyevent 96
Start-Sleep -Seconds 1
Save-EmulatorScreen controller-settings
adb.exe -s $serial shell input gamepad keyevent 97
Start-Sleep -Milliseconds 650
adb.exe -s $serial shell input gamepad keyevent 97
Test-GameLog
Write-Host 'Check the emulator-*.png screens in android/build for focus, the score and the restored board.'
