[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$NodeExe,
    [string]$Image = 'els63-package-test',
    [string]$FrontendImage = 'els68-frontend-test',
    [ValidateRange(1024, 65535)][int]$Port = 18163,
    [string]$BrowserChannel = 'chrome',
    [string]$EvidencePath,
    [string]$AuditScript,
    [switch]$AuditOnly,
    [string]$Grep,
    [ValidateRange(1, 10)][int]$RepeatEach = 1
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$run = 'els63-package-' + [guid]::NewGuid().ToString('N').Substring(0, 16)
$network = "$run-net"
$database = "$run-db"
$application = "$run-app"
$frontend = "$run-frontend"
$networkId = $databaseId = $applicationId = $frontendId = $null
$evidence = $null
$phase = 'image check'
$dbPassword = [guid]::NewGuid().ToString('N')
$staffPassword = [guid]::NewGuid().ToString('N')
$curlCommand = if ($env:OS -eq 'Windows_NT') { 'curl.exe' } else { 'curl' }
$old = @{}
$settings = @{
    ELS_PACKAGED_DB_CONTAINER = $database
    ELS_PACKAGED_DB_USER = 'els63_app'
    ELS_PACKAGED_DB_NAME = 'els63_smoke'
    ELS_PACKAGED_BASE_URL = "http://127.0.0.1:$Port"
    ELS_PACKAGED_STAFF_USER = 'els63-synthetic-staff'
    ELS_PACKAGED_STAFF_PASSWORD = $staffPassword
    ELS_BROWSER_CHANNEL = $BrowserChannel
    POSTGRES_PASSWORD = $dbPassword
    ELS_DB_PASSWORD = $dbPassword
    ELS_STAFF_PASSWORD = $staffPassword
}
foreach ($name in $settings.Keys) {
    $old[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
    [Environment]::SetEnvironmentVariable($name, $settings[$name], 'Process')
}
try {
    docker image inspect $Image *> $null
    if ($LASTEXITCODE -ne 0) { throw "Required packaged image '$Image' is unavailable." }
    docker image inspect $FrontendImage *> $null
    if ($LASTEXITCODE -ne 0) { throw "Required frontend image '$FrontendImage' is unavailable." }
    $phase = 'network and database startup'
    $networkId = docker network create $network
    if ($LASTEXITCODE -ne 0) { throw 'Could not create the owned smoke-test network.' }
    $databaseId = docker create --name $database --network $network --network-alias postgres `
        --tmpfs /var/lib/postgresql/data -e POSTGRES_DB=els63_smoke -e POSTGRES_USER=els63_app -e POSTGRES_PASSWORD `
        postgres:17.5-alpine
    if ($LASTEXITCODE -ne 0) { throw 'Could not start the owned PostgreSQL container.' }
    docker start $databaseId | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Could not start the owned PostgreSQL container.' }
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        docker exec $database pg_isready -U els63_app -d els63_smoke *> $null
        if ($LASTEXITCODE -eq 0) { break }
        Start-Sleep -Milliseconds 500
    }
    if ($LASTEXITCODE -ne 0) { throw 'Owned PostgreSQL did not become ready.' }
    $phase = 'packaged application startup'
    $applicationId = docker create --name $application --network $network --network-alias app `
        -e ELS_DB_URL=jdbc:postgresql://postgres:5432/els63_smoke -e ELS_DB_USERNAME=els63_app -e ELS_DB_PASSWORD `
        -e ELS_STAFF_USERNAME=$($settings.ELS_PACKAGED_STAFF_USER) -e ELS_STAFF_PASSWORD `
        -e "ELS_TRUSTED_APP_ORIGIN=$($settings.ELS_PACKAGED_BASE_URL)" $Image
    if ($LASTEXITCODE -ne 0) { throw 'Could not create the packaged application container.' }
    docker start $applicationId | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Could not start the packaged application container.' }
    $frontendId = docker create --name $frontend --network $network -p "127.0.0.1:$Port`:8080" $FrontendImage
    if ($LASTEXITCODE -ne 0) { throw 'Could not create the frontend proxy container.' }
    docker start $frontendId | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Could not start the frontend proxy container.' }
    $phase = 'packaged application readiness'
    $ready = $false
    for ($attempt = 0; $attempt -lt 120; $attempt++) {
        & $curlCommand --fail --silent --max-time 2 "$($settings.ELS_PACKAGED_BASE_URL)/actuator/health" *> $null
        if ($LASTEXITCODE -eq 0) { $ready = $true; break }
        Start-Sleep -Milliseconds 500
    }
    if (-not $ready) { throw 'Packaged application did not become healthy.' }
    if (-not $AuditOnly) {
    $phase = 'packaged browser assertions'
    Push-Location (Join-Path $repoRoot 'frontend')
    try {
        $previousErrorActionPreference = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        $browserArgs = @('node_modules/@playwright/test/cli.js', 'test', '-c', 'playwright.packaged.config.ts', '--reporter=line')
        if ($Grep) { $browserArgs += @('--grep', $Grep) }
        if ($RepeatEach -gt 1) { $browserArgs += @('--repeat-each', [string]$RepeatEach) }
        $playwrightOutput = & $NodeExe @browserArgs 2>&1
        $playwrightExitCode = $LASTEXITCODE
        $ErrorActionPreference = $previousErrorActionPreference
        if ($EvidencePath) {
            $playwrightOutput | Set-Content -LiteralPath ((Join-Path $repoRoot $EvidencePath) + '.log') -Encoding utf8
        }
        $playwrightOutput | Write-Output
        if ($playwrightExitCode -ne 0) { throw 'Packaged same-origin browser smoke failed.' }
    } finally { Pop-Location }
    }
    if ($AuditOnly -and -not $AuditScript) { throw 'AuditOnly requires an audit script.' }
    if ($AuditScript) {
        $phase = 'frontend performance audit'
        & $NodeExe $AuditScript
        if ($LASTEXITCODE -ne 0) { throw 'Frontend audit failed.' }
    }
    if ($EvidencePath) {
        $evidence = @{
            card = 'ELS-68'; status = 'passed'; image = $Image; frontendImage = $FrontendImage; auditOnly = [bool]$AuditOnly; testFilter = $Grep; repeatEach = $RepeatEach
            assertions = if ($AuditOnly) { @('Lighthouse audit only; browser suite was not executed in this invocation') } elseif ($Grep) { @('Filtered packaged browser checks only; inspect testFilter, repeatEach and the runner log') } else { @('allowlisted shell routes and assets', 'unknown route rejected', 'unauthenticated JSON API challenge', 'real same-origin staff sign-in', 'same-origin persisted equipment CRUD', 'JSON API and missing-asset 404s', 'shell no-store and immutable fingerprinted assets', 'initial JavaScript gzip budget', 'packaged lending and persisted-state acceptance in Chrome/Firefox') }
        }
    }
} catch {
    if ($EvidencePath) {
        $destination = Join-Path $repoRoot $EvidencePath
        $parent = Split-Path -Parent $destination
        New-Item -ItemType Directory -Force $parent | Out-Null
        if ($phase -eq 'packaged application readiness') {
            docker logs $application 2>&1 | Set-Content -LiteralPath ($destination + '.app.log') -Encoding utf8
            docker logs $frontend 2>&1 | Set-Content -LiteralPath ($destination + '.frontend.log') -Encoding utf8
        }
        [IO.File]::WriteAllText($destination, (@{
            card = 'ELS-68'; status = 'failed'; phase = $phase; failureType = $_.Exception.GetType().Name; testFilter = $Grep; repeatEach = $RepeatEach
        } | ConvertTo-Json), [Text.UTF8Encoding]::new($false))
    }
    throw
} finally {
    $cleanupFailed = $false
    try {
        foreach ($containerId in @($frontendId, $applicationId, $databaseId)) {
            if ($containerId -match '^[0-9a-f]{64}$') {
                docker rm -f $containerId *> $null
                if ($LASTEXITCODE -ne 0) { $cleanupFailed = $true }
            }
        }
        if ($networkId -match '^[0-9a-f]{64}$') {
            docker network rm $networkId *> $null
            if ($LASTEXITCODE -ne 0) { $cleanupFailed = $true }
        }
    } finally {
        foreach ($name in $old.Keys) { [Environment]::SetEnvironmentVariable($name, $old[$name], 'Process') }
    }
    if ($cleanupFailed) { throw "Cleanup failed for packaged project '$run'. Check its owned Docker resources." }
}
if ($evidence) {
    $destination = Join-Path $repoRoot $EvidencePath
    New-Item -ItemType Directory -Force (Split-Path -Parent $destination) | Out-Null
    $evidence.cleanup = 'passed; owned containers and network removed; PostgreSQL used tmpfs'
    [IO.File]::WriteAllText($destination, ($evidence | ConvertTo-Json -Depth 3), [Text.UTF8Encoding]::new($false))
}
Write-Output 'PASS: requested packaged browser/audit phase completed; inspect its scoped result record.'
