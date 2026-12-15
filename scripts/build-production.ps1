# ============================================================================
# Diwali Chittu - Production Build Script (Single Server on Port 8080)
# Usage (PowerShell in project root):
#   .\scripts\build-production.ps1
# ============================================================================
$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
$FrontendDir = Join-Path $RootDir "frontend"
$BackendDir = Join-Path $RootDir "backend"

Write-Host "`n[1/2] Building React frontend into backend/src/main/resources/static..." -ForegroundColor Yellow
Push-Location $FrontendDir
try {
    npm run build:prod
    if ($LASTEXITCODE -ne 0) { throw "Frontend production build failed." }
} finally {
    Pop-Location
}

Write-Host "`n[2/2] Packaging single runnable Spring Boot JAR..." -ForegroundColor Yellow
$mvnCmd = Get-Command mvn -ErrorAction SilentlyContinue
if ($mvnCmd) {
    Push-Location $BackendDir
    try {
        mvn clean package -DskipTests
        if ($LASTEXITCODE -ne 0) { throw "Maven package failed." }
    } finally {
        Pop-Location
    }
    Write-Host "`nDONE! Run .\scripts\start-chittu.ps1 to start the app on port 8080." -ForegroundColor Green
} else {
    Write-Host "`nFrontend is built and copied into backend/src/main/resources/static!" -ForegroundColor Green
    Write-Host "Maven (mvn) is not on PATH in this terminal. You can either:" -ForegroundColor Cyan
    Write-Host "  1) Refresh & run ChittuApplication in Eclipse (already serves UI on http://localhost:8080), OR"
    Write-Host "  2) Right-click project in Eclipse -> Run As -> Maven build... -> Goals: clean package -DskipTests"
}
