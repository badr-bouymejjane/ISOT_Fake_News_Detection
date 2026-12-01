
param(
    [ValidateSet("start", "stop")]
    [string]$Action = "start"
)

$ErrorActionPreference = "Stop"

$Root = $PSScriptRoot
$Frontend = Join-Path $Root "frontend"
$Python = Join-Path $Root ".venv\Scripts\python.exe"

$StateDir = Join-Path $Root ".veriscope"
$StateFile = Join-Path $StateDir "processes.json"

$BackendUrl = "http://127.0.0.1:8000"
$FrontendUrl = "http://127.0.0.1:8443"

Set-Location $Root

function Write-Step($Message) {
    Write-Host "[VERISCOPE] $Message" -ForegroundColor Cyan
}

function Write-Success($Message) {
    Write-Host "[OK] $Message" -ForegroundColor Green
}

function Test-Http($Url) {
    try {
        $Response = Invoke-WebRequest `
            -Uri $Url `
            -UseBasicParsing `
            -TimeoutSec 3

        return ($Response.StatusCode -eq 200)
    }
    catch {
        return $false
    }
}

function Test-Port($Port) {
    $Listener = Get-NetTCPConnection `
        -LocalPort $Port `
        -State Listen `
        -ErrorAction SilentlyContinue

    return ($null -ne $Listener)
}

function Stop-Servers {

    if (-not (Test-Path $StateFile)) {
        Write-Step "No launcher-managed servers found."
        return
    }

    $Records = Get-Content $StateFile -Raw |
        ConvertFrom-Json

    foreach ($Record in $Records) {

        $Process = Get-Process `
            -Id $Record.ProcessId `
            -ErrorAction SilentlyContinue

        if ($Process) {

            $ActualStart = $Process.StartTime.
                ToUniversalTime().Ticks.ToString()

            if ($ActualStart -eq $Record.StartTicks) {

                Write-Step "Stopping $($Record.Name)..."

                & taskkill.exe /PID $Record.ProcessId /T /F |
                    Out-Null

                if ($LASTEXITCODE -ne 0) {
                    throw "Could not stop $($Record.Name)."
                }
            }
        }
    }

    Remove-Item $StateFile -ErrorAction SilentlyContinue

    Write-Success "Launcher-managed servers stopped."
}

function Save-Processes($Processes) {

    $Records = @(
        foreach ($Process in $Processes) {
            @{
                Name = $Process.Name
                ProcessId = $Process.Id
                StartTicks = $Process.StartTime.
                    ToUniversalTime().Ticks.ToString()
            }
        }
    )

    ConvertTo-Json -InputObject $Records |
        Set-Content $StateFile -Encoding UTF8
}

Clear-Host

Write-Host ""
Write-Host "==========================================" `
    -ForegroundColor Green
Write-Host "     VERISCOPE INTELLIGENCE PLATFORM" `
    -ForegroundColor Green
Write-Host "==========================================" `
    -ForegroundColor Green
Write-Host ""

if ($Action -eq "stop") {
    Stop-Servers
    exit 0
}

$Started = @()

try {

    Write-Step "Checking development environment..."

    if (-not (Test-Path $Python)) {
        throw "Python virtual environment not found."
    }

    if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
        throw "Node.js or npm is not installed."
    }

    if (-not (Test-Path "$Frontend\node_modules")) {
        throw "Frontend dependencies missing. Run npm ci."
    }

    if (-not (Test-Path "$Frontend\package.json")) {
        throw "Frontend package.json not found."
    }

    Write-Success "Development environment verified."

    if (Test-Path $StateFile) {

        if (
            (Test-Http "$BackendUrl/api/health") -and
            (Test-Http $FrontendUrl)
        ) {
            Write-Success "Local endpoints already responding."
            Start-Process $FrontendUrl
            exit 0
        }

        Stop-Servers
    }

    if ((Test-Port 8000) -or (Test-Port 8443)) {
        throw "Port 8000 or 8443 is already in use. Stop the existing servers first."
    }

    New-Item `
        -ItemType Directory `
        -Path $StateDir `
        -Force | Out-Null

    Write-Step "Starting FastAPI..."

    $BackendProcess = Start-Process `
        -FilePath $Python `
        -ArgumentList @(
            "-m", "uvicorn",
            "backend.main:app",
            "--host", "127.0.0.1",
            "--port", "8000"
        ) `
        -WorkingDirectory $Root `
        -RedirectStandardOutput "$StateDir\backend.log" `
        -RedirectStandardError "$StateDir\backend-error.log" `
        -PassThru

    $Started += $BackendProcess
    Save-Processes $Started

    Write-Step "Starting React..."

    $FrontendProcess = Start-Process `
        -FilePath "cmd.exe" `
        -ArgumentList @(
            "/c",
            "npm run dev -- --host 127.0.0.1 --port 8443 --strictPort"
        ) `
        -WorkingDirectory $Frontend `
        -RedirectStandardOutput "$StateDir\frontend.log" `
        -RedirectStandardError "$StateDir\frontend-error.log" `
        -PassThru

    $Started += $FrontendProcess
    Save-Processes $Started

    Write-Step "Checking server availability..."

    $Deadline = (Get-Date).AddSeconds(120)
    $Ready = $false

    while ((Get-Date) -lt $Deadline) {

        $BackendReady = Test-Http "$BackendUrl/api/health"
        $FrontendReady = Test-Http $FrontendUrl

        if ($BackendReady -and $FrontendReady) {
            $Ready = $true
            break
        }

        foreach ($Process in $Started) {
            $Process.Refresh()

            if ($Process.HasExited) {
                throw "A server exited unexpectedly. Check .veriscope logs."
            }
        }

        Start-Sleep -Seconds 2
    }

    if (-not $Ready) {
        throw "Servers did not become ready. Check .veriscope logs."
    }

    Write-Success "FastAPI is online."
    Write-Success "React is online."

    $Health = Invoke-RestMethod "$BackendUrl/api/health"

    if ($Health.model_loaded -eq $true) {
        Write-Success "eHCAN model loaded."
    }
    else {
        Write-Host "[INFO] eHCAN model not connected yet." `
            -ForegroundColor Yellow
    }

    Write-Host ""
    Write-Host "Application: $FrontendUrl" `
        -ForegroundColor Green

    Write-Host "API: $BackendUrl/docs"
    Write-Host ""

    Start-Process $FrontendUrl

    Write-Success "Veriscope launched successfully."

}
catch {

    Write-Host "[ERROR] $($_.Exception.Message)" `
        -ForegroundColor Red

    if ($Started.Count -gt 0) {
        try {
            Stop-Servers
        }
        catch {
            Write-Host "Automatic cleanup failed." `
                -ForegroundColor Yellow
        }
    }

    Write-Host "Logs directory: $StateDir"

    exit 1
}
