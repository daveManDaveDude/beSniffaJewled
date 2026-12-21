# Run the installed lab package only. No discovery, installation or save clearing.
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$Device,
    [ValidateSet('gpu','baseline','hybrid','full')][string[]]$Modes = @('hybrid','full','full','hybrid'),
    [switch]$BothOrders
)
$ErrorActionPreference='Stop'
. "$PSScriptRoot\..\env.ps1"
$package='uk.co.davemandave.besinffajewled.tv.lab'
if ((adb.exe -s $Device get-state) -ne 'device') {throw 'Connect and authorise the test TV first.'}
if (!(adb.exe -s $Device shell pm path $package | Select-String '^package:')) {
    throw 'Install Jewels-3D-Test.apk on the selected TV first.'
}
$dir=Join-Path $PSScriptRoot '..\build\lab'
New-Item -Path $dir -ItemType Directory -Force | Out-Null
$results=@()
if ($BothOrders) {
    $reverse=@{hybrid='full';full='hybrid'}
    if ($Modes -join ',' -ne 'hybrid,full,full,hybrid') {throw 'Use -BothOrders with the default modes.'}
    $Modes += @($Modes | ForEach-Object { $reverse[$_] })
}
foreach ($mode in $Modes) {
    $launch=adb.exe -s $Device shell am start -S -W -n "$package/.LabActivity" --es run $mode
    if (!($launch -match 'Status: ok')) {throw "Unable to launch $mode"}
    $processId=adb.exe -s $Device shell pidof -s $package
    if (!$processId) {throw 'Lab process missing'}
    for ($i=0; $i -lt 36; $i++) {
        Start-Sleep -Seconds 2
        $log=adb.exe -s $Device logcat -d "--pid=$processId" -v raw -s JewelsLab:I PippaTV:E AndroidRuntime:E
        if ($log -match 'LAB DONE|LAB FAIL|FATAL EXCEPTION') {break}
    }
    $log | Tee-Object -FilePath "$dir\$mode-$processId.log"
    if (!($log -match 'LAB DONE') -or ($log -match 'LAB FAIL|FATAL EXCEPTION|Game line')) {
        throw "Incomplete $mode trial"
    }
    if ($mode -ne 'gpu') { $results += "$dir\$mode-$processId.log" }
}
if ($results.Count) {
    node "$PSScriptRoot\summarize.cjs" @results
    if ($LASTEXITCODE -ne 0) { throw 'Could not validate the results.' }
}
