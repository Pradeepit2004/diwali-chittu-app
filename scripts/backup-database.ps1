# ============================================================================
# Diwali Chittu - MySQL Database Backup Script (UTF-8 / Tamil Safe)
# Usage (PowerShell in project root):
#   .\scripts\backup-database.ps1
#
# Saves a timestamped .sql backup inside e:\Chittu App\backups\
# ============================================================================
param(
    [string]$DbUser = "root",
    [string]$DbName = "diwali_chittu"
)

$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
$BackupDir = Join-Path $RootDir "backups"
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

# Locate mysqldump (either on PATH or default MySQL 8.0 install folder)
$mysqldump = (Get-Command mysqldump -ErrorAction SilentlyContinue).Source
if (-not $mysqldump) {
    $defaultPath = "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe"
    if (Test-Path $defaultPath) {
        $mysqldump = $defaultPath
    } else {
        Write-Host "mysqldump.exe was not found. Add MySQL bin folder to PATH or check installation." -ForegroundColor Red
        exit 1
    }
}

$stamp = Get-Date -Format "yyyy-MM-dd_HHmm"
$outFile = Join-Path $BackupDir "${DbName}_${stamp}.sql"

# Read MySQL password securely without echoing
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
    Write-Host "Backing up '$DbName' to $outFile ..." -ForegroundColor Yellow
    & $mysqldump `
        --user=$DbUser `
        --single-transaction `
        --routines `
        --triggers `
        --default-character-set=utf8mb4 `
        --result-file=$outFile `
        $DbName

    if ($LASTEXITCODE -ne 0) {
        throw "mysqldump exited with code $LASTEXITCODE"
    }
} finally {
    Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue
}

$sizeKb = [Math]::Round((Get-Item $outFile).Length / 1KB, 1)
Write-Host "Backup complete: $outFile ($sizeKb KB)" -ForegroundColor Green
Write-Host "Tip: Copy this file weekly to Google Drive or a USB drive for extra safety." -ForegroundColor Cyan
