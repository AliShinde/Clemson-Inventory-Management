# Registers the daily inventory report as a Windows Scheduled Task for the
# DOCKER deployment. At 08:00 it runs a one-off "report" container:
#     docker compose run --rm report
#
# Runs as the interactive logged-in user (NOT SYSTEM) on purpose: Docker
# Desktop's engine is only available inside the user's session, so the task
# must run in that session. WakeToRun + StartWhenAvailable still cover the
# "asleep while logged in" and "missed while off" cases.
#
# Run from an ELEVATED PowerShell:  .\deploy\register-report-task-docker.ps1
# Prereqs: Docker Desktop installed and set to start on login; the stack has
#          been brought up at least once (docker compose up -d --build).

$ErrorActionPreference = "Stop"

$TaskName    = "ClemsonInventoryReport"
$RepoRoot    = Split-Path -Parent $PSScriptRoot
$ComposeFile = Join-Path $RepoRoot "docker-compose.yml"

$docker = (Get-Command docker -ErrorAction SilentlyContinue).Source
if (-not $docker) { throw "docker not found on PATH. Install Docker Desktop first." }
if (-not (Test-Path $ComposeFile)) { throw "Compose file not found: $ComposeFile" }

$arg = "compose -f `"$ComposeFile`" --project-directory `"$RepoRoot`" run --rm report"

$action  = New-ScheduledTaskAction -Execute $docker -Argument $arg -WorkingDirectory $RepoRoot
$trigger = New-ScheduledTaskTrigger -Daily -At 8:00am
$principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Highest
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
    -Description "Daily Clemson inventory expiry/threshold alert email (Docker)."

Write-Host "Scheduled task '$TaskName' registered for 08:00 daily (Docker, catch-up + wake)."
Write-Host "Test it now with:  Start-ScheduledTask -TaskName $TaskName"
