param([switch]$MySql)
$ErrorActionPreference = 'Stop'
if ($MySql) {
    Push-Location $PSScriptRoot
    try { docker compose up -d --wait mysql; if($LASTEXITCODE -ne 0) { throw 'MySQL startup failed' } } finally { Pop-Location }
    $env:SPRING_PROFILES_ACTIVE = 'mysql'
} else { $env:SPRING_PROFILES_ACTIVE = 'local' }
$backend = Join-Path $PSScriptRoot 'backend'
$frontend = Join-Path $PSScriptRoot 'frontend'
foreach ($port in @(3000,8080)) { if(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "Port $port is already in use. Stop the existing process first." } }
if (-not (Test-Path (Join-Path $frontend 'node_modules'))) { Push-Location $frontend; try { npm.cmd install; if($LASTEXITCODE -ne 0){throw 'npm install failed'} } finally { Pop-Location } }
Push-Location $backend
try { & .\mvnw.ps1 package -DskipTests; if($LASTEXITCODE -ne 0){throw 'Backend build failed'} } finally { Pop-Location }
$server=Start-Process java -ArgumentList '-jar','target/rummikub-server-0.1.0.jar' -WorkingDirectory $backend -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $backend 'server.log') -RedirectStandardError (Join-Path $backend 'server-error.log')
try {
    $ready=$false
    for($attempt=0;$attempt -lt 60;$attempt++) {
        if($server.HasExited){throw 'Backend exited; check backend/server.log and server-error.log'}
        try { Invoke-RestMethod 'http://127.0.0.1:8080/api/health' | Out-Null; $ready=$true; break } catch { Start-Sleep -Seconds 1 }
    }
    if(-not $ready){throw 'Backend did not become ready within 60 seconds'}
    Write-Host 'Rummikub Club: http://localhost:3000 (Ctrl+C to stop)'
    Push-Location $frontend
    try { npm.cmd run dev } finally { Pop-Location }
} finally { if(-not $server.HasExited) { Stop-Process -Id $server.Id } }
