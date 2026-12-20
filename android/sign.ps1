[CmdletBinding(DefaultParameterSetName='Sign')]
param(
    [Parameter(Mandatory,ParameterSetName='Sign')][string]$Jdk,
    [Parameter(Mandatory,ParameterSetName='Sign')][string]$Signer,
    [Parameter(Mandatory,ParameterSetName='Sign')][string]$InputApk,
    [Parameter(Mandatory,ParameterSetName='Sign')][string]$OutputApk,
    [Parameter(ParameterSetName='Sign')][switch]$CreateKey,
    [Parameter(Mandatory,ParameterSetName='Backup')][string]$BackupTo
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$scope = [Security.Cryptography.DataProtectionScope]::CurrentUser
$base = Join-Path $env:LOCALAPPDATA 'beSinffaJewled'
$private = Join-Path $base 'signing'
$store = Join-Path $private 'tv-release.p12'
$secret = Join-Path $private 'password.dpapi'
if ($BackupTo) {
    if (Test-Path -LiteralPath $BackupTo) { throw 'Choose a new backup file name.' }
    $Jdk = (Get-ChildItem -LiteralPath (Join-Path $base 'toolchain') -Directory -Filter 'jdk-17*' |
        Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName
}
$keytool = Join-Path $Jdk 'bin\keytool.exe'
try {
    if ($CreateKey -and !(Test-Path -LiteralPath $store) -and !(Test-Path -LiteralPath $secret)) {
        New-Item -ItemType Directory -Path $private -Force | Out-Null
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
        $bytes = New-Object byte[] 32
        $rng.GetBytes($bytes)
        $rng.Dispose()
        $env:PIPPA_KEY_PASS = [Convert]::ToBase64String($bytes)
        # Windows DPAPI binds this value to the current Windows user and PC.
        [IO.File]::WriteAllBytes($secret, [Security.Cryptography.ProtectedData]::Protect($bytes,$null,$scope))
        & $keytool -genkeypair -keystore $store -storetype PKCS12 -storepass:env PIPPA_KEY_PASS -alias pippa-tv -keyalg RSA -keysize 3072 -validity 12000 -dname 'CN=beSinffaJewled TV'
        if ($LASTEXITCODE -ne 0) { throw 'Release key creation failed.' }
    }
    if (!(Test-Path -LiteralPath $store) -or !(Test-Path -LiteralPath $secret)) {
        throw 'Missing release key or password. Restore the existing pair. Only use --init-key on the first release.'
    }
    $pass = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($secret),$null,$scope)
    $env:PIPPA_KEY_PASS = [Convert]::ToBase64String($pass)
    if ($BackupTo) {
        # keytool prompts for a separate password for the portable backup.
        & $keytool -importkeystore -srckeystore $store -srcstoretype PKCS12 -srcstorepass:env PIPPA_KEY_PASS -destkeystore $BackupTo -deststoretype PKCS12
    } else {
        & (Join-Path $Jdk 'bin\java.exe') -jar $Signer sign --ks $store --ks-key-alias pippa-tv --ks-pass env:PIPPA_KEY_PASS --v4-signing-enabled false --out $OutputApk $InputApk
    }
    if ($LASTEXITCODE -ne 0) { throw 'Signing or backup failed.' }
} finally {
    $env:PIPPA_KEY_PASS = $null
}
