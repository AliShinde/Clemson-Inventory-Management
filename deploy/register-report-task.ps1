# Registers the daily inventory report as a Windows Scheduled Task.
# Runs the one-shot report script at 08:00, runs headless as SYSTEM, wakes the
# machine, and catches up if a run was missed (e.g. laptop was off overnight).
#
# Run from an ELEVATED PowerShell:  .\deploy\register-report-task.ps1
# Prereqs: Node.js installed, backend built (cd backend; npm run build).

$ErrorActionPreference = "Stop"

$TaskName    = "ClemsonInventoryReport"
$RepoRoot    = Split-Path -Parent $PSScriptRoot
$BackendDir  = Join-Path $RepoRoot "backend"
$ReportScript = Join-Path $BackendDir "dist\jobs\runReport.js"

$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { throw "Node.js not found on PATH. Install Node LTS first." }
if (-not (Test-Path $ReportScript)) {
    throw "Build output missing: $ReportScript. Run 'npm run build' in backend\ first."
}

$action  = New-ScheduledTaskAction -Execute $node -Argument "`"$ReportScript`"" -WorkingDirectory $BackendDir
$trigger = New-ScheduledTaskTrigger -Daily -At 8:00am
$principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet `
    -StartWhenAvailable `
    -WakeToRun `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries

if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
}

Register-ScheduledTask -TaskName $TaskName `
    -Action $action -Trigger $trigger -Principal $principal -Settings $settings `
    -Description "Daily Clemson inventory expiry/threshold alert email."

Write-Host "Scheduled task '$TaskName' registered for 08:00 daily (with catch-up + wake)."
Write-Host "Test it now with:  Start-ScheduledTask -TaskName $TaskName"
