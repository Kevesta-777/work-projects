# Deploy Localito monorepo to DigitalOcean production
# Run from repo root: .\scripts\deploy-to-production.ps1 [--all|--backend-only|--frontend-only]
# Requires: SSH key at $env:USERPROFILE\.ssh\localito_do_key
# Source: LocaLeeto/localito (main branch)

$ErrorActionPreference = "Stop"
$RepoRoot = if (Test-Path ".\server") { (Get-Location).Path } else { Split-Path -Parent (Split-Path -Parent $PSScriptRoot) }
if (-not (Test-Path "$RepoRoot\server")) { throw "Run from repo root. server/ not found." }

$Droplet = "root@206.189.113.204"
$Key = "$env:USERPROFILE\.ssh\localito_do_key"
$SshOpts = "-i `"$Key`" -o StrictHostKeyChecking=no"

$DeployBackend = $true
$DeployFrontend = $false
foreach ($arg in $args) {
  if ($arg -eq "--frontend-only") { $DeployBackend = $false; $DeployFrontend = $true }
  elseif ($arg -eq "--all") { $DeployBackend = $true; $DeployFrontend = $true }
  elseif ($arg -eq "--backend-only") { $DeployBackend = $true; $DeployFrontend = $false }
}

if (-not (Test-Path $Key)) { throw "SSH key not found: $Key" }

function Run-Ssh { param([string]$Command) & ssh -i $Key -o StrictHostKeyChecking=no $Droplet $Command }
function Copy-ToServer { param([string]$Local, [string]$Remote) & scp -i $Key -o StrictHostKeyChecking=no $Local "${Droplet}:${Remote}" }

Write-Host "Deploying to production (LocaLeeto/localito -> droplet)..." -ForegroundColor Cyan

if ($DeployBackend) {
  Write-Host "`n[Backend] Copying server files..." -ForegroundColor Yellow
  $svcFiles = Get-ChildItem "$RepoRoot\server\src\services\*.ts"
  foreach ($f in $svcFiles) { Copy-ToServer $f.FullName "/root/Localito-Backend/src/services/$($f.Name)" }
  Copy-ToServer "$RepoRoot\server\src\routes\index.ts" "/root/Localito-Backend/src/routes/"
  Copy-ToServer "$RepoRoot\server\src\authToken.ts" "/root/Localito-Backend/src/"
  Copy-ToServer "$RepoRoot\server\package.json" "/root/Localito-Backend/"
  Write-Host "  npm install + pm2 restart backend..." -ForegroundColor Yellow
  Run-Ssh "source ~/.nvm/nvm.sh && cd /root/Localito-Backend && npm install && pm2 restart backend"
  Write-Host "  Backend done." -ForegroundColor Green
}

if ($DeployFrontend) {
  Write-Host "`n[Frontend] Syncing client to Localito-Web..." -ForegroundColor Yellow
  Run-Ssh "source ~/.nvm/nvm.sh && cd /root/Localito-Web && npm install && pm2 restart frontend"
  Write-Host "  (Copy client files manually if needed; structure may differ)" -ForegroundColor Gray
  Write-Host "  Frontend done." -ForegroundColor Green
}

Write-Host "`nVerify: https://api.localito.com/api/health" -ForegroundColor Cyan
