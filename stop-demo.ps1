$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$demoDirectory = Join-Path $PSScriptRoot '.artifacts/demo'
$statePath = Join-Path $demoDirectory 'state.json'
if (-not (Test-Path -LiteralPath $statePath)) { Write-Host 'No demo session recorded.'; return }
$state = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
if ($state.status -in @('failed', 'stopped')) { Write-Host 'Demo is stopped.'; return }
# A nonce requests shutdown from our supervisor only. Never kill by port/name/PID.
@{ token = $state.token } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $demoDirectory 'stop.json') -Encoding ASCII
for ($attempt = 0; $attempt -lt 30; $attempt++) {
    Start-Sleep -Milliseconds 500
    $latest = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
    if ($latest.token -eq $state.token -and $latest.status -in @('stopped', 'failed')) { Write-Host 'Demo website and tunnel stopped.'; return }
}
throw 'Supervisor did not confirm shutdown. Inspect .artifacts/demo; no unrelated process was stopped.'
