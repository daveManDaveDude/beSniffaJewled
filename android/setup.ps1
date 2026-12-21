# Installs a per-user command-line toolchain. No administrator access required.
[CmdletBinding()]
param([switch]$AcceptAndroidSdkLicense, [switch]$WithEmulator)
$ErrorActionPreference = 'Stop'
if (!$AcceptAndroidSdkLicense) {
    $answer = Read-Host 'Do you accept the Google Android SDK licence at https://developer.android.com/studio/terms? [yes/no]'
    if ($answer -ne 'yes') { throw 'SDK licence not accepted.' }
}
$base = Join-Path $env:LOCALAPPDATA 'beSinffaJewled\toolchain'
$sdk = Join-Path $base 'sdk'
New-Item -ItemType Directory -Force -Path $base | Out-Null

function Get-VerifiedArchive($url, $dest, $algorithm, $expected) {
    if (!(Test-Path -LiteralPath $dest) -or (Get-FileHash -LiteralPath $dest -Algorithm $algorithm).Hash -ne $expected) {
        curl.exe --fail --silent --show-error --location --retry 3 --output $dest $url
        if ($LASTEXITCODE -ne 0) { throw "Download failed for $url" }
    }
    if ((Get-FileHash -LiteralPath $dest -Algorithm $algorithm).Hash -ne $expected) { throw "Checksum mismatch for $dest" }
}

$jdk = Get-ChildItem -LiteralPath $base -Directory -Filter 'jdk-17*' |
    Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'bin\javac.exe') } |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (!$jdk) {
    $api = 'https://api.adoptium.net/v3/assets/latest/17/hotspot?architecture=x64&image_type=jdk&os=windows&vendor=eclipse'
    $asset = (Invoke-RestMethod -Uri $api)[0].binary.package
    if ($asset.link -notlike 'https://github.com/adoptium/temurin17-binaries/releases/download/*') { throw 'Unexpected JDK download URL' }
    $zip = Join-Path $base 'temurin17.zip'
    Get-VerifiedArchive $asset.link $zip SHA256 $asset.checksum
    tar.exe -xf $zip -C $base
    if ($LASTEXITCODE -ne 0) { throw 'JDK extraction failed' }
    $jdk = Get-ChildItem -LiteralPath $base -Directory -Filter 'jdk-17*' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
}
$env:JAVA_HOME = $jdk.FullName
$env:ANDROID_HOME = $sdk
$tools = Join-Path $sdk 'cmdline-tools'
$manager = Join-Path $tools 'latest\bin\sdkmanager.bat'
if (!(Test-Path -LiteralPath $manager)) {
    [xml]$catalog = (Invoke-WebRequest -UseBasicParsing -Uri 'https://dl.google.com/android/repository/repository2-3.xml').Content
    $pkg = $catalog.'sdk-repository'.remotePackage | Where-Object { $_.path -eq 'cmdline-tools;19.0' }
    $archive = ($pkg.archives.archive | Where-Object { $_.'host-os' -eq 'windows' }).complete
    if (!$archive -or $archive.url -notmatch '^commandlinetools-win-[0-9]+_latest\.zip$') { throw 'Missing Windows command line tools in SDK catalogue' }
    $zip = Join-Path $base $archive.url
    Get-VerifiedArchive ('https://dl.google.com/android/repository/' + $archive.url) $zip SHA1 $archive.checksum.'#text'
    New-Item -ItemType Directory -Force -Path $tools | Out-Null
    tar.exe -xf $zip -C $tools
    if ($LASTEXITCODE -ne 0) { throw 'SDK tools extraction failed' }
    Rename-Item -LiteralPath (Join-Path $tools 'cmdline-tools') -NewName latest
}
# Accept only the licence prompted by these stable SDK packages.
$packages = @('platforms;android-35','build-tools;35.0.0','platform-tools')
if ($WithEmulator) { $packages += @('emulator','system-images;android-31;android-tv;x86') }
'y' | & $manager "--sdk_root=$sdk" @packages
if ($LASTEXITCODE -ne 0) { throw 'SDK package installation failed' }
foreach ($file in 'platforms\android-35\android.jar','build-tools\35.0.0\apksigner.bat','platform-tools\adb.exe') {
    if (!(Test-Path -LiteralPath (Join-Path $sdk $file))) { throw "Missing $file" }
}
& (Join-Path $env:JAVA_HOME 'bin\javac.exe') -version
& (Join-Path $sdk 'platform-tools\adb.exe') version
Write-Host "Ready in $base. Run node build.cjs --android from the project folder."
