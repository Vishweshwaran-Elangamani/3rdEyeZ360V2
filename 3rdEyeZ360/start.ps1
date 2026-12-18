Write-Host "Starting 3rdEyeZ360 Electron App..." -ForegroundColor Cyan

# Use the folder containing this script as the project root.

# This prevents the recovery copy from accidentally launching the original project.

$projectRoot = if ($PSScriptRoot) { $PSScriptRoot } else { (Get-Location).Path }

$electronPath = Join-Path $projectRoot "electron-app"

$packageJsonPath = Join-Path $electronPath "package.json"

$envFile = Join-Path $electronPath ".env"

# Validate the Electron folder.

if (-not (Test-Path -LiteralPath $electronPath -PathType Container)) {

    Write-Host "Electron app folder was not found:" -ForegroundColor Red

    Write-Host $electronPath -ForegroundColor Red

    exit 1

}

# Validate package.json.

if (-not (Test-Path -LiteralPath $packageJsonPath -PathType Leaf)) {

    Write-Host "Electron package.json was not found:" -ForegroundColor Red

    Write-Host $packageJsonPath -ForegroundColor Red

    exit 1

}

# Read LOCAL_* and HOST_* profiles from electron-app\.env.

$envMap = @{}

if (Test-Path -LiteralPath $envFile -PathType Leaf) {

    Get-Content -LiteralPath $envFile | ForEach-Object {

        $line = $_.Trim()

        if ($line -and -not $line.StartsWith('#') -and $line.Contains('=')) {

            $parts = $line.Split('=', 2)

            $envMap[$parts[0].Trim()] = $parts[1].Trim()

        }

    }

}

$localBackend   = if ($envMap['LOCAL_BACKEND_URL'])   { $envMap['LOCAL_BACKEND_URL'] }   else { 'http://localhost:3000' }

$localDetection = if ($envMap['LOCAL_DETECTION_URL']) { $envMap['LOCAL_DETECTION_URL'] } else { 'http://127.0.0.1:5001' }

$hostBackend    = if ($envMap['HOST_BACKEND_URL'])    { $envMap['HOST_BACKEND_URL'] }    else { 'http://192.168.62.105:3000' }

$hostDetection  = if ($envMap['HOST_DETECTION_URL'])  { $envMap['HOST_DETECTION_URL'] }  else { 'http://192.168.62.105:5001' }

Write-Host ""

Write-Host "Select Backend Mode:" -ForegroundColor Cyan

Write-Host "  [1] Local ($localBackend)" -ForegroundColor Green

Write-Host "  [2] Host  ($hostBackend)" -ForegroundColor Yellow

Write-Host ""

do {

    $choice = (Read-Host "Enter 1 for Local or 2 for Host").Trim()

} while ($choice -notin @('1', '2'))

if ($choice -eq '2') {

    $modeName     = 'HOST'

    $backendUrl   = $hostBackend

    $detectionUrl = $hostDetection

    $useRemote    = 'true'

} else {

    $modeName     = 'LOCAL'

    $backendUrl   = $localBackend

    $detectionUrl = $localDetection

    $useRemote    = 'false'

}

Write-Host "Project Root  : $projectRoot" -ForegroundColor Green

Write-Host "Electron folder found." -ForegroundColor Green

Write-Host "Mode selected : $modeName ($backendUrl)" -ForegroundColor Cyan

Write-Host "Starting Electron in a new PowerShell window..." -ForegroundColor Yellow

# Escape single quotes in paths before embedding them in the child PowerShell script.

$escapedProjectRoot  = $projectRoot.Replace("'", "''")

$escapedElectronPath = $electronPath.Replace("'", "''")

$electronCommand = @"

`$Host.UI.RawUI.WindowTitle = '3rdEyeZ360 Electron ($modeName)'

`$ErrorActionPreference = 'Continue'

`$env:ENABLE_EYE_DETECTION = 'true'

`$env:ENABLE_HEAD_EYE_FUSION = 'true'

`$env:VITE_BACKEND_URL = '$backendUrl'

`$env:VITE_DETECTION_URL = '$detectionUrl'

`$env:BACKEND_URL = '$backendUrl'

`$env:DETECTION_URL = '$detectionUrl'

`$env:USE_REMOTE_BACKEND = '$useRemote'

Set-Location -LiteralPath '$escapedElectronPath'

Write-Host ''

Write-Host '3rdEyeZ360 Electron Configuration' -ForegroundColor Cyan

Write-Host '---------------------------------' -ForegroundColor DarkGray

Write-Host 'Mode            : $modeName' -ForegroundColor Yellow

Write-Host 'Backend URL     : $backendUrl' -ForegroundColor Green

Write-Host 'Detection URL   : $detectionUrl' -ForegroundColor Green

Write-Host 'Remote Backend  : $useRemote' -ForegroundColor Green

Write-Host 'Eye Detection   : ENABLED' -ForegroundColor Green

Write-Host 'Head-Eye Fusion : ENABLED' -ForegroundColor Green

Write-Host 'Project Root    : $escapedProjectRoot' -ForegroundColor Green

Write-Host 'Electron Path   : $escapedElectronPath' -ForegroundColor Green

Write-Host ''

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {

    Write-Host 'npm was not found in PATH.' -ForegroundColor Red

    Write-Host 'Install Node.js or restart PowerShell after installing Node.js.' -ForegroundColor Yellow

    Write-Host ''

    Read-Host 'Press Enter to close'

    exit 1

}

if (-not (Test-Path -LiteralPath 'node_modules' -PathType Container)) {

    Write-Host 'node_modules was not found.' -ForegroundColor Yellow

    Write-Host 'Installing Electron dependencies...' -ForegroundColor Yellow

    npm install

    if (`$LASTEXITCODE -ne 0) {

        Write-Host ''

        Write-Host 'npm install failed.' -ForegroundColor Red

        Read-Host 'Press Enter to close'

        exit `$LASTEXITCODE

    }

}

Write-Host 'Starting Electron...' -ForegroundColor Yellow

Write-Host ''

npm run dev

`$electronExitCode = `$LASTEXITCODE

if (`$electronExitCode -ne 0) {

    Write-Host ''

    Write-Host 'Electron failed to start.' -ForegroundColor Red

    Write-Host "Exit code: `$electronExitCode" -ForegroundColor Red

    Write-Host ''

    Read-Host 'Press Enter to close'

    exit `$electronExitCode

}

Write-Host ''

Write-Host 'Electron process ended.' -ForegroundColor Yellow

Read-Host 'Press Enter to close'

"@

# Encode command as UTF-16LE Base64 so quotes/newlines never break child PowerShell startup.

$encodedCommand = [Convert]::ToBase64String([System.Text.Encoding]::Unicode.GetBytes($electronCommand))

try {

    $startParams = @{

        FilePath     = "powershell.exe"

        ArgumentList = @(

            "-NoExit",

            "-ExecutionPolicy", "Bypass",

            "-EncodedCommand", $encodedCommand

        )

        PassThru     = $true

    }

    $electronProcess = Start-Process @startParams

    Write-Host ""

    Write-Host "Electron startup terminal opened successfully." -ForegroundColor Green

    Write-Host "Mode           : $modeName" -ForegroundColor Cyan

    Write-Host "Backend URL    : $backendUrl" -ForegroundColor Cyan

    Write-Host "Detection URL  : $detectionUrl" -ForegroundColor Cyan

    Write-Host "Process ID     : $($electronProcess.Id)" -ForegroundColor Cyan

    Write-Host "Eye detection  : Enabled" -ForegroundColor Cyan

    Write-Host "Head-eye fusion: Enabled" -ForegroundColor Cyan

    Write-Host ""

    Write-Host "Docker and Python are not started by this script." -ForegroundColor DarkGray

}

catch {

    Write-Host ""

    Write-Host "Failed to open the Electron startup terminal." -ForegroundColor Red

    Write-Host $_.Exception.Message -ForegroundColor Red

    exit 1

}
 