# Installs the Clemson Inventory server (API + React UI) as a Windows service
# using NSSM, so it starts on boot (before login) and auto-restarts on crash.
#
# Run from an ELEVATED PowerShell:  .\deploy\install-service.ps1
# Prereqs: Node.js installed, NSSM on PATH (choco install nssm), backend built
#          (cd backend; npm run build) and frontend built (npm run build at root).

$ErrorActionPreference = "Stop"

$ServiceName = "ClemsonInventory"
$RepoRoot    = Split-Path -Parent $PSScriptRoot
$BackendDir  = Join-Path $RepoRoot "backend"
$EntryScript = Join-Path $BackendDir "dist\index.js"
$LogDir      = Join-Path $BackendDir "logs"

# --- sanity checks ---
$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { throw "Node.js not found on PATH. Install Node LTS first." }
if (-not (Get-Command nssm -ErrorAction SilentlyContinue)) {
    throw "nssm not found on PATH. Install it (choco install nssm) or add it to PATH."
}
if (-not (Test-Path $EntryScript)) {
    throw "Build output missing: $EntryScript. Run 'npm run build' in backend\ first."
}
if (-not (Test-Path $LogDir)) { New-Item -ItemType Directory -Path $LogDir | Out-Null }

# --- (re)install service ---
if (nssm status $ServiceName 2>$null) {
    Write-Host "Service '$ServiceName' already exists - removing and reinstalling..."
    nssm stop   $ServiceName | Out-Null
    nssm remove $ServiceName confirm | Out-Null
}

nssm install $ServiceName $node $EntryScript
nssm set $ServiceName AppDirectory $BackendDir
nssm set $ServiceName AppStdout   (Join-Path $LogDir "service-out.log")
nssm set $ServiceName AppStderr   (Join-Path $LogDir "service-err.log")
nssm set $ServiceName Start SERVICE_AUTO_START
nssm set $ServiceName AppExit Default Restart

nssm start $ServiceName
Write-Host "Service '$ServiceName' installed and started. UI: http://localhost:5000"
