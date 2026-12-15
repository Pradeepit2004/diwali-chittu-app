# ============================================================================
# Diwali Chittu - Daily Startup Script (Single Server: UI + API on Port 8080)
# Usage (PowerShell in project root):
#   .\scripts\start-chittu.ps1
#
# Optional externalized secrets (recommended in production):
#   $env:DB_PASSWORD = "your_mysql_password"
#   $env:JWT_SECRET  = "your_64_char_random_secret"
#   .\scripts\start-chittu.ps1
# ============================================================================
$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
$TargetDir = Join-Path $RootDir "backend\target"

$jar = Get-ChildItem -Path $TargetDir -Filter "diwali-chittu-backend-*.jar" -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -notlike "*.original" } |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

if (-not $jar) {
    Write-Host "No packaged JAR found in backend\target." -ForegroundColor Red
    Write-Host "Run .\scripts\build-production.ps1 first (or package via Eclipse)." -ForegroundColor Yellow
    exit 1
}

# Detect local Wi-Fi / LAN IPv4 address for phone access
$lanIp = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object {
        $_.IPAddress -notlike "127.*" -and
        $_.IPAddress -notlike "169.254.*" -and
        $_.InterfaceAlias -notlike "*Virtual*" -and
        $_.InterfaceAlias -notlike "*Loopback*"
    } |
    Select-Object -First 1).IPAddress

Write-Host "====================================================" -ForegroundColor Magenta
Write-Host "  Diwali Chittu Management App (Single Server)" -ForegroundColor Yellow
Write-Host "====================================================" -ForegroundColor Magenta
Write-Host "  JAR       : $($jar.Name)"
Write-Host "  PC URL    : http://localhost:8080" -ForegroundColor Green
if ($lanIp) {
    Write-Host "  Phone URL : http://${lanIp}:8080" -ForegroundColor Cyan
}
Write-Host "  Press Ctrl+C to stop the server safely."
Write-Host "====================================================`n" -ForegroundColor Magenta

java -jar $jar.FullName
