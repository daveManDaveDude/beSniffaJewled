# Update an enrolled TV explicitly. Never discover devices or install a test APK.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ipaddress]$Address,
    [Parameter(Mandatory)][ValidateSet('BRAVIA 4K AE2','BRAVIA 4K VH2')][string]$ExpectedModel,
    [switch]$Launch
)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\env.ps1"
if ($Address.AddressFamily -ne 'InterNetwork') { throw 'Enter the TV IPv4 address.' }
$device = "$($Address.IPAddressToString):5555"
$app = 'uk.co.davemandave.besinffajewled.tv'
$apk = Join-Path $PSScriptRoot 'build\beSinffaJewled-TV.apk'
$digest = (Get-FileHash -LiteralPath $apk -Algorithm SHA256).Hash
if ($digest -ne (Get-Content -LiteralPath "$apk.sha256" -Raw).Split(' ')[0]) { throw 'Release checksum mismatch' }
apksigner.bat verify $apk
if ($LASTEXITCODE -ne 0) { throw 'APK signature failed verification' }
$info = aapt2.exe dump badging $apk | Select-String '^package:'
if ($LASTEXITCODE -ne 0 -or "$info" -notmatch "^package: name='$([regex]::Escape($app))' versionCode='(\d+)' versionName='([^']+)'") {
    throw 'Expected the signed main app'
}
$code = [int]$Matches[1]
$version = $Matches[2]
$manifest = ([xml](Get-Content -LiteralPath "$PSScriptRoot\AndroidManifest.xml" -Raw)).manifest
if ($code -ne $manifest.versionCode -or $version -ne $manifest.versionName) { throw 'Rebuild the current release first.' }

function Get-InstalledGame {
    $row = @(adb.exe -s $device shell pm list packages -U --show-versioncode $app |
        Where-Object { $_ -match "^package:$([regex]::Escape($app))\s+" })
    if ($row.Count -ne 1 -or $row[0] -notmatch 'versionCode:(\d+)\s+uid:(\d+)') {
        throw 'Expected one existing main installation. Use INSTALL.md for first installation.'
    }
    return @{ Code = [int]$Matches[1]; Uid = $Matches[2] }
}

$existing = adb.exe devices | Select-String "^$([regex]::Escape($device))\s+device\s*$"
if (!$existing) {
    $reply = adb.exe connect $device
    if ($LASTEXITCODE -ne 0 -or $reply -notmatch '^(already )?connected to ') { throw "Could not connect to $ExpectedModel." }
}
try {
    $model = adb.exe -s $device shell getprop ro.product.model
    if ($LASTEXITCODE -ne 0 -or $model -cne $ExpectedModel) { throw 'Check the connection and TV model.' }
    $awake = adb.exe -s $device shell dumpsys power | Select-String '^\s*mWakefulness=Awake\b'
    if (!$awake) { Write-Host "Skipped $model. TV is asleep or power unknown."; return }
    $before = Get-InstalledGame
    if ($before.Code -gt $code) { throw 'Refusing a downgrade.' }
    if ($before.Code -lt $code) {
        $playing = adb.exe -s $device shell dumpsys activity activities | Select-String "(?:mResumedActivity|topResumedActivity).*?$([regex]::Escape($app))/.+GameActivity"
        if ($LASTEXITCODE -ne 0 -or $playing) { throw 'Cannot update while game is open or state is unknown.' }
        Write-Host "Updating $model from version code $($before.Code) to $version ($code)"
        adb.exe -s $device install -r $apk
        if ($LASTEXITCODE -ne 0) { throw 'Update failed. Keep the existing installation.' }
    }
    $after = Get-InstalledGame
    if ($after.Code -ne $code -or $after.Uid -ne $before.Uid) { throw 'Check the installed version and app identity.' }
    $path = adb.exe -s $device shell pm path $app | Select-Object -First 1
    if ($path -notmatch '^package:(/data/app/[a-zA-Z0-9~/_.+=-]+/base\.apk)$') { throw 'Unexpected APK path.' }
    $installed = adb.exe -s $device shell sha256sum $Matches[1]
    if (!$installed -or $installed.Split(' ')[0] -ne $digest) { throw 'Installed bytes differ. Check the release and version code.' }
    Write-Host "Verified $version on $model with unchanged app UID and SHA-256 $digest"
    if ($Launch) {
        adb.exe -s $device shell am start -W -n "$app/.GameActivity"
        if ($LASTEXITCODE -ne 0) { throw 'Game launch failed.' }
        Start-Sleep -Seconds 8
        $gamePid = adb.exe -s $device shell pidof -s $app
        if (!$gamePid) { throw 'Game stopped during startup.' }
        $errors = adb.exe -s $device logcat -d "--pid=$gamePid" -s PippaTV:E AndroidRuntime:E
        if ($LASTEXITCODE -ne 0 -or $errors) { throw "Check the game log. $errors" }
        Write-Host 'Game running without startup errors.'
    }
} finally {
    if (!$existing) { adb.exe disconnect $device | Out-Null }
}
