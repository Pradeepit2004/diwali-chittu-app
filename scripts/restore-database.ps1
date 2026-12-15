# ============================================================================
# Diwali Chittu - MySQL Database Restore Script
# Usage (PowerShell in project root):
#   .\scripts\restore-database.ps1 -BackupFile ".\backups\diwali_chittu_2026-12-15_2300.sql"
# ============================================================================
param(
    [Parameter(Mandatory = $true)]
    [string]$BackupFile,
    [string]$DbUser = "root",
    [string]$DbName = "diwali_chittu"
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $BackupFile)) {
    Write-Host "Backup file not found: $BackupFile" -ForegroundColor Red
    exit 1
}

$mysql = (Get-Command mysql -ErrorAction SilentlyContinue).Source
if (-not $mysql) {
    $defaultPath = "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"
    if (Test-Path $defaultPath) {
        $mysql = $defaultPath
    } else {
        Write-Host "mysql.exe was not found. Add MySQL bin folder to PATH." -ForegroundColor Red
        exit 1
    }
}

Write-Host "WARNING: This will overwrite current tables in '$DbName' using:" -ForegroundColor Yellow
Write-Host "  $BackupFile"
$confirm = Read-Host "Type YES to continue"
if ($confirm -ne "YES") {
    Write-Host "Restore cancelled." -ForegroundColor Cyan
    exit 0
}

$plainPassword = $env:DB_PASSWORD
if (-not $plainPassword) {
    $sec = Read-Host "Enter MySQL password for '$DbUser'" -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
    try {
        $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
}

$env:MYSQL_PWD = $plainPassword
try {
    Write-Host "Restoring '$DbName'..." -ForegroundColor Yellow
    Get-Content -Raw -Encoding UTF8 $BackupFile | & $mysql --user=$DbUser --default-character-set=utf8mb4 $DbName
    if ($LASTEXITCODE -ne 0) {
        throw "mysql exited with code $LASTEXITCODE"
    }
    Write-Host "Restore complete!" -ForegroundColor Green
} finally {
    Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue
}
