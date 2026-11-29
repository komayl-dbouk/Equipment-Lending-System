param(
    [Parameter(Mandatory = $true)][string]$NodeExe,
    [Parameter(Mandatory = $true)][string]$JavaHome,
    [string]$BrowserCache,
    [string]$TestConfig = 'playwright.real.config.ts',
    [string]$Grep
)
$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$output = Join-Path $repoRoot 'target/els56-browser'
New-Item -ItemType Directory -Path $output -Force | Out-Null
$jar = Join-Path $repoRoot 'target/equipment-lending-system-0.0.1-SNAPSHOT.jar'
if (-not (Test-Path -LiteralPath $jar)) { throw 'Run the documented Java verify/build first.' }
$saved = @{}
$settings = @{
    ELS_DB_URL = 'jdbc:postgresql://127.0.0.1:15432/els_pr32_browser'
    ELS_DB_USERNAME = 'els_pr32_review'
    ELS_DB_PASSWORD = [guid]::NewGuid().ToString('N')
    ELS_STAFF_USERNAME = 'els56-synthetic-staff'
    ELS_STAFF_PASSWORD = [guid]::NewGuid().ToString('N')
    ELS_TRUSTED_APP_ORIGIN = 'http://127.0.0.1:14132'
    ELS_REAL_DB_USER = 'els_pr32_review'
    ELS_REAL_STAFF_USER = 'els56-synthetic-staff'
}
$settings.ELS_REAL_STAFF_PASSWORD = $settings.ELS_STAFF_PASSWORD
if ($BrowserCache) { $settings.PLAYWRIGHT_BROWSERS_PATH = $BrowserCache }
$settings.ELS_REAL_DB_CONTAINER = "els56-browser-$PID"
foreach ($key in $settings.Keys) {
    $saved[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
    [Environment]::SetEnvironmentVariable($key, $settings[$key], 'Process')
}
$containerId = $null
$app = $null
Push-Location $repoRoot
try {
    $started = docker run --pull=never --name $settings.ELS_REAL_DB_CONTAINER `
        -e POSTGRES_DB=els_pr32_browser -e POSTGRES_USER=els_pr32_review `
        -e "POSTGRES_PASSWORD=$env:ELS_DB_PASSWORD" -p 127.0.0.1:15432:5432 -d postgres:17.5-alpine
    if ($LASTEXITCODE -ne 0) { throw 'Disposable database startup failed; no existing resources will be stopped.' }
    $containerId = ($started | Select-Object -Last 1).Trim()
    $ready = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        docker exec $containerId pg_isready -U els_pr32_review -d els_pr32_browser *> $null
        if ($LASTEXITCODE -eq 0) { $ready = $true; break }
        Start-Sleep -Seconds 1
    }
    if (-not $ready) { throw 'Disposable database is not ready.' }
    $app = Start-Process -FilePath (Join-Path $JavaHome 'bin/java.exe') `
        -ArgumentList @('-jar', ('"' + $jar + '"'), '--server.port=18132') `
        -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $output 'app.log') `
        -RedirectStandardError (Join-Path $output 'app-error.log')
    $healthy = $false
    for ($attempt = 0; $attempt -lt 120; $attempt++) {
        try {
            $response = Invoke-WebRequest -Uri 'http://127.0.0.1:18132/actuator/health' -UseBasicParsing -TimeoutSec 2
            if ($response.StatusCode -eq 200) { $healthy = $true; break }
        } catch {}
        Start-Sleep -Seconds 1
    }
    if (-not $healthy) { throw 'Synthetic application did not become healthy.' }
    Push-Location frontend
    try {
        $browserArgs = @('node_modules/@playwright/test/cli.js', 'test', '-c', $TestConfig, '--reporter=line')
        if ($Grep) { $browserArgs += @('--grep', $Grep) }
        & $NodeExe @browserArgs
        if ($LASTEXITCODE -ne 0) { throw 'Real browser/API/SQL assertions failed.' }
    } finally { Pop-Location }
} finally {
    if ($app -and -not $app.HasExited) { Stop-Process -Id $app.Id }
    if ($containerId) {
        docker stop $containerId | Out-Null
        docker rm $containerId | Out-Null
    }
    foreach ($key in $saved.Keys) { [Environment]::SetEnvironmentVariable($key, $saved[$key], 'Process') }
    Pop-Location
}
