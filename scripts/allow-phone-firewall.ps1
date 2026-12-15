# ============================================================================
# Diwali Chittu - Windows Firewall Rule for Android Phone Wi-Fi Access
# Run PowerShell AS ADMINISTRATOR once:
#   .\scripts\allow-phone-firewall.ps1
# ============================================================================
$ErrorActionPreference = "Stop"

foreach ($port in @(8080, 5173)) {
    $name = "Diwali Chittu App Port $port"
    $existing = Get-NetFirewallRule -DisplayName $name -ErrorAction SilentlyContinue
    if ($existing) {
        Write-Host "Firewall rule already exists: $name" -ForegroundColor Cyan
    } else {
        New-NetFirewallRule `
            -DisplayName $name `
            -Direction Inbound `
            -Protocol TCP `
            -LocalPort $port `
            -Action Allow `
            -Profile Any | Out-Null
        Write-Host "Added firewall rule: $name (TCP $port)" -ForegroundColor Green
    }
}
