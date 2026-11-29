param(
    [Parameter(Mandatory)][string]$NodeExe,
    [Parameter(Mandatory)][string]$JavaHome,
    [string]$BrowserCache,
    [string]$PostgresBin,
    [switch]$VerifyDatabaseProfile,
    [switch]$IncludeBoundaryChecks
)
$ErrorActionPreference='Stop'
$repo=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
if (-not $PostgresBin) {
    & "$PSScriptRoot/run-browser-boundary.ps1" -NodeExe $NodeExe -JavaHome $JavaHome -BrowserCache $BrowserCache -TestConfig playwright.students.config.ts
    return
}
if ((& (Join-Path $PostgresBin 'postgres.exe') --version) -notmatch 'PostgreSQL\) 17\.5$') { throw 'Use the pinned PostgreSQL 17.5 binaries.' }
$jar=Join-Path $repo 'target/equipment-lending-system-0.0.1-SNAPSHOT.jar'
if (-not (Test-Path -LiteralPath $jar)) { throw 'Run the required Maven verification first.' }
foreach ($port in @(15432,18132,14132,14133)) {
    $probe=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$port)
    try { $probe.Start() } finally { $probe.Stop() }
}
$ownedRoot=[IO.Path]::GetFullPath((Join-Path $repo 'target/els58-browser'))
$owned=Join-Path $ownedRoot ([guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force $owned | Out-Null
$data=Join-Path $owned 'pgdata'; $passwordFile=Join-Path $owned 'admin.password'
$adminPassword=[guid]::NewGuid().ToString('N')
[IO.File]::WriteAllText($passwordFile,$adminPassword)
$settings=@{
 JAVA_HOME=$JavaHome; Path=((Split-Path $NodeExe -Parent)+';'+(Join-Path $JavaHome bin)+';'+$env:Path)
 MAVEN_OPTS='-Xms16m -Xmx256m -XX:+UseSerialGC'; JAVA_TOOL_OPTIONS='-Xms16m -Xmx384m -XX:+UseSerialGC'
 ELS_DB_URL='jdbc:postgresql://127.0.0.1:15432/els_pr32_browser'; ELS_DB_USERNAME='els_pr32_review'; ELS_DB_PASSWORD=[guid]::NewGuid().ToString('N')
 ELS_TEST_DB_URL='jdbc:postgresql://127.0.0.1:15432/equipment_lending_test'; ELS_TEST_DB_USERNAME='equipment_test'; ELS_TEST_DB_PASSWORD=[guid]::NewGuid().ToString('N')
 ELS_STAFF_USERNAME='els58-synthetic-staff'; ELS_STAFF_PASSWORD=[guid]::NewGuid().ToString('N'); ELS_TRUSTED_APP_ORIGIN='http://127.0.0.1:14132'
 ELS_REAL_DB_NAME='els_pr32_browser'; ELS_REAL_DB_USER='els_pr32_review'; ELS_REAL_DB_PORT='15432'; ELS_REAL_PSQL=(Join-Path $PostgresBin psql.exe)
 ELS_REAL_STAFF_USER='els58-synthetic-staff'; ELS_REAL_DB_CONTAINER=$null
}
$settings.ELS_REAL_STAFF_PASSWORD=$settings.ELS_STAFF_PASSWORD
$settings.ELS_REAL_DB_PASSWORD=$settings.ELS_DB_PASSWORD
if ($BrowserCache) { $settings.PLAYWRIGHT_BROWSERS_PATH=$BrowserCache }
$saved=@{}; foreach($key in $settings.Keys){$saved[$key]=[Environment]::GetEnvironmentVariable($key,'Process');[Environment]::SetEnvironmentVariable($key,$settings[$key],'Process')}
$oldPgPassword=$env:PGPASSWORD; $started=$false; $app=$null
Push-Location $repo
try {
    $ErrorActionPreference='Continue'
    & (Join-Path $PostgresBin initdb.exe) -D $data -U els58_admin --pwfile=$passwordFile -A scram-sha-256 -E UTF8 --locale=C *> (Join-Path $owned initdb.log)
    if ($LASTEXITCODE -ne 0) { throw 'Task-owned initdb failed; inspect the ignored log.' }
    $ErrorActionPreference='Stop'
    $starter=Start-Process -FilePath (Join-Path $PostgresBin pg_ctl.exe) -WindowStyle Hidden -PassThru `
      -ArgumentList @('-D',('"'+$data+'"'),'-l',('"'+(Join-Path $owned postgres.log)+'"'),'-o','"-p 15432 -h 127.0.0.1 -c shared_buffers=32MB -c max_connections=50"','-w','start') `
      -RedirectStandardOutput (Join-Path $owned pgctl.log) -RedirectStandardError (Join-Path $owned pgctl-error.log)
    $started=$true
    if (-not $starter.WaitForExit(20000)) { throw 'Owned PostgreSQL startup timed out.' }
    $env:PGPASSWORD=$adminPassword
    $identity=& (Join-Path $PostgresBin psql.exe) -X -h 127.0.0.1 -p 15432 -U els58_admin -d postgres -Atc 'SELECT current_setting(''server_version'');'
    if ($LASTEXITCODE -ne 0 -or $identity -ne '17.5') { throw 'Owned PostgreSQL identity/readiness failed.' }
    $ddl="CREATE ROLE els_pr32_review LOGIN PASSWORD '$env:ELS_DB_PASSWORD'; CREATE DATABASE els_pr32_browser OWNER els_pr32_review; CREATE ROLE equipment_test LOGIN PASSWORD '$env:ELS_TEST_DB_PASSWORD'; CREATE DATABASE equipment_lending_test OWNER equipment_test;"
    $ddl | & (Join-Path $PostgresBin psql.exe) -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p 15432 -U els58_admin -d postgres *> (Join-Path $owned provision.log)
    if ($LASTEXITCODE -ne 0) { throw 'Owned database provisioning failed.' }
    $env:PGPASSWORD=$null
    if ($VerifyDatabaseProfile) {
        $ErrorActionPreference='Continue'
        & "$repo/mvnw.cmd" --batch-mode --no-transfer-progress -Pdatabase-test verify *> (Join-Path $owned database-verify.log)
        $code=$LASTEXITCODE; $ErrorActionPreference='Stop'
        if ($code -ne 0) { throw 'Required PostgreSQL Maven verification failed; inspect the ignored log.' }
    }
    $app=Start-Process -FilePath (Join-Path $JavaHome bin/java.exe) -WindowStyle Hidden -PassThru `
      -ArgumentList @('-jar',('"'+$jar+'"'),'--server.address=127.0.0.1','--server.port=18132') `
      -RedirectStandardOutput (Join-Path $owned app.log) -RedirectStandardError (Join-Path $owned app-error.log)
    & "$repo/tools/demo/wait-for-health.ps1" -BaseUrl http://127.0.0.1:18132 -TimeoutSeconds 60
    Push-Location frontend
    try {
        $configs=@('playwright.students.config.ts'); if ($IncludeBoundaryChecks) { $configs=@('playwright.real.config.ts')+$configs }
        foreach($config in $configs){
            $ErrorActionPreference='Continue'
            & $NodeExe node_modules/@playwright/test/cli.js test -c $config --reporter=line *> (Join-Path $owned "$config.log")
            $code=$LASTEXITCODE; $ErrorActionPreference='Stop'
            Get-Content (Join-Path $owned "$config.log") -Tail 8
            if ($code -ne 0) { throw "Real browser assertions failed for $config; no passing result is inferred." }
        }
    } finally { Pop-Location }
    $privateTokens=@($adminPassword,$settings.ELS_DB_PASSWORD,$settings.ELS_TEST_DB_PASSWORD,$settings.ELS_STAFF_PASSWORD,
      ('Basic '+[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("$($settings.ELS_STAFF_USERNAME):$($settings.ELS_STAFF_PASSWORD)"))))
    $exposed=$false
    foreach($file in Get-ChildItem -LiteralPath $owned -Filter '*.log' -File){
        $text=Get-Content -LiteralPath $file.FullName -Raw
        if($text){foreach($token in $privateTokens){if($text.Contains($token)){$exposed=$true}}}
    }
    @{privateValuesFound=$exposed;scope='Task-owned app/test logs; generated credentials and complete Authorization header only'} | ConvertTo-Json | Set-Content (Join-Path $owned privacy.json)
    if($exposed){throw 'Private credentials found in ignored run logs; do not publish the evidence.'}
    Write-Output "PASS: native PostgreSQL 17.5, isolated browser/test roles, actual authenticated browser/API/SQL checks. Ignored evidence: $owned"
} finally {
    if ($app) { $app.Refresh(); if (-not $app.HasExited) { Stop-Process -Id $app.Id } }
    if ($started) {
        $ErrorActionPreference='Continue'
        & (Join-Path $PostgresBin pg_ctl.exe) -D $data -m fast -w -t 15 stop *> (Join-Path $owned stop.log)
        if ($LASTEXITCODE -eq 0) {
            $resolved=[IO.Path]::GetFullPath($data)
            if (-not $resolved.StartsWith($ownedRoot+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)) { throw 'Cleanup target outside task-owned root.' }
            Remove-Item -LiteralPath $resolved -Recurse -Force
            Remove-Item -LiteralPath $passwordFile -Force
        } else { Write-Warning 'Owned database stop failed; data/private cleanup config retained for recovery.' }
    } elseif(Test-Path -LiteralPath $passwordFile) { Remove-Item -LiteralPath $passwordFile -Force }
    $env:PGPASSWORD=$oldPgPassword
    foreach($key in $saved.Keys){[Environment]::SetEnvironmentVariable($key,$saved[$key],'Process')}
    Pop-Location
}
