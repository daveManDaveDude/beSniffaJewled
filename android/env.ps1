# Optional interactive shell activation. Dot-source with . .\android\env.ps1
$tvToolchain = Join-Path $env:LOCALAPPDATA 'beSinffaJewled\toolchain'
$tvJava = Get-ChildItem -LiteralPath $tvToolchain -Directory -Filter 'jdk-17*' |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (!$tvJava -or !(Test-Path -LiteralPath (Join-Path $tvToolchain 'sdk\platforms\android-35\android.jar'))) {
    throw 'Run android/setup.ps1 first.'
}
$env:JAVA_HOME = $tvJava.FullName
$env:ANDROID_HOME = Join-Path $tvToolchain 'sdk'
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\build-tools\35.0.0;$env:ANDROID_HOME\emulator;$env:ANDROID_HOME\cmdline-tools\latest\bin;$env:Path"
