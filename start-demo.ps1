param([switch]$LocalOnly, [ValidateSet('cloudflare','ngrok')][string]$Tunnel='ngrok', [string]$NgrokOrigin)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$demoDirectory = Join-Path $PSScriptRoot '.artifacts/demo'
New-Item -ItemType Directory -Path $demoDirectory -Force | Out-Null
$statePath = Join-Path $demoDirectory 'state.json'
if (Test-Path -LiteralPath $statePath) {
    $previous = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
    if ($previous.status -in @('starting', 'running', 'local-running', 'security-preflight-passed', 'waiting-for-public-https') -and (Get-Process -Id $previous.pid -ErrorAction SilentlyContinue)) { throw 'Demo already running or starting. Use stop-demo.ps1 first.' }
}
if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot '.next/BUILD_ID'))) { throw 'Run npm.cmd run build first.' }
Set-Content -LiteralPath (Join-Path $demoDirectory 'cloudflared.yml') -Value '{}' -Encoding ASCII
$node = (Get-Command node.exe -ErrorAction Stop).Source
$supervisor = Join-Path $PSScriptRoot 'scripts/demo-supervisor.mjs'
$demoArguments = @('"' + $supervisor + '"')
if ($LocalOnly) { $demoArguments += '--local-only' }
elseif ($Tunnel -eq 'ngrok') {
    if ($NgrokOrigin -cnotmatch '^https://[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.ngrok-free\.(app|dev)$') { throw 'Supply one exact HTTPS ngrok Free origin, without path or port.' }
    $ngrok = (Get-Command ngrok.exe -ErrorAction Stop).Source
    # Microsoft Store app-execution aliases are not regular files to Node.
    # Resolve the registered package executable; do not copy binaries or config.
    if ($ngrok -like '*\Microsoft\WindowsApps\ngrok.exe') {
        $ngrokPackage = Get-AppxPackage 'ngrok.ngrok' | Select-Object -First 1
        if (-not $ngrokPackage) { throw 'Registered ngrok package not found.' }
        $ngrok = Join-Path $ngrokPackage.InstallLocation 'ngrok.exe'
    }
    $demoArguments += @('--ngrok', '--ngrok-origin', $NgrokOrigin, '--ngrok-binary', ('"' + $ngrok + '"'))
}
$child = Start-Process -FilePath $node -ArgumentList $demoArguments -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $demoDirectory 'supervisor.log') -RedirectStandardError (Join-Path $demoDirectory 'supervisor-error.log')
for ($attempt = 0; $attempt -lt 180; $attempt++) {
    Start-Sleep -Seconds 1
    try { $state = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json } catch { continue }
    if ($state.pid -ne $child.Id) { continue }
    if ($state.status -eq 'running') { Write-Host "Demo URL: $($state.url)"; Write-Host 'Stop: .\stop-demo.ps1'; return }
    if ($state.status -eq 'local-running') { Write-Host 'Production local: http://127.0.0.1:3102'; if (-not $LocalOnly) { Write-Warning 'Public HTTPS unavailable. Use stop-demo.ps1 before retrying.' }; return }
    if ($state.status -in @('failed', 'stopped')) { throw "Demo start stopped: $($state.reason)" }
}
& (Join-Path $PSScriptRoot 'stop-demo.ps1')
throw 'Demo startup timed out.'
