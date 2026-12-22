[CmdletBinding()]
param(
    [string]$EnvFile
)

$ErrorActionPreference = "Stop"

if ($EnvFile) {
    $resolved = (Resolve-Path -LiteralPath $EnvFile).Path
    foreach ($line in Get-Content -LiteralPath $resolved) {
        if ($line -match '^\s*#' -or $line -notmatch '=') { continue }
        $name, $value = $line -split '=', 2
        [Environment]::SetEnvironmentVariable($name.Trim(), $value.Trim(), 'Process')
    }
}

$required = @(
    'POSTGRES_PASSWORD', 'RABBITMQ_PASSWORD', 'JWT_SIGNING_KEY', 'API_ALLOWED_HOSTS',
    'CUSTOMER_ORIGIN', 'SMTP_HOST', 'SMTP_FROM',
    'SMTP_USERNAME', 'SMTP_PASSWORD', 'SEPAY_MERCHANT_ID', 'SEPAY_SECRET_KEY', 'SEPAY_IPN_SECRET_KEY', 'CUSTOMER_PUBLIC_ORIGIN'
)
$secretNames = @('POSTGRES_PASSWORD', 'RABBITMQ_PASSWORD', 'JWT_SIGNING_KEY', 'SMTP_PASSWORD', 'SEPAY_IPN_SECRET_KEY')
$placeholder = '(?i)(replace|change.?me|local.?dev|example\.test|password$|secret$|guest$|postgres$)'

$errors = [System.Collections.Generic.List[string]]::new()
foreach ($name in $required) {
    $value = [Environment]::GetEnvironmentVariable($name, 'Process')
    if ([string]::IsNullOrWhiteSpace($value)) {
        $errors.Add("Missing $name")
        continue
    }
    if ($value -match $placeholder) { $errors.Add("$name still contains a placeholder value") }
    if ($secretNames -contains $name -and $value.Length -lt 24) { $errors.Add("$name must contain at least 24 characters") }
    if ($name -eq 'RABBITMQ_PASSWORD' -and $value -notmatch '^[A-Za-z0-9._~-]+$') {
        $errors.Add('RABBITMQ_PASSWORD may contain only URL-safe A-Z a-z 0-9 . _ ~ - characters')
    }
}

foreach ($originName in @('CUSTOMER_ORIGIN', 'CUSTOMER_PUBLIC_ORIGIN')) {
    $origin = [Environment]::GetEnvironmentVariable($originName, 'Process')
    if ($origin -and $origin -notmatch '^https://') { $errors.Add("$originName must use HTTPS") }
}

if ($env:POWER_BI_EMBED_ENABLED -eq 'true') {
    $powerBiIds = @('TENANT', 'CLIENT', 'WORKSPACE', 'REPORT', 'DATASET')
    foreach ($id in $powerBiIds) {
        $name = "POWER_BI_${id}_ID"
        $value = [Environment]::GetEnvironmentVariable($name, 'Process')
        $parsed = [Guid]::Empty
        if (-not [Guid]::TryParse($value, [ref]$parsed) -or $parsed -eq [Guid]::Empty) {
            $errors.Add("$name must be a nonzero GUID when Power BI embedding is enabled")
        }
    }
    if ([string]::IsNullOrWhiteSpace($env:POWER_BI_CLIENT_SECRET) -or $env:POWER_BI_CLIENT_SECRET -match $placeholder) {
        $errors.Add('POWER_BI_CLIENT_SECRET is required when Power BI embedding is enabled')
    }
}

if ($errors.Count -gt 0) {
    Write-Error ($errors -join "`n")
    exit 1
}

$infra = Join-Path $PSScriptRoot '../src/infra'
Push-Location $infra
try {
    & docker compose -f docker-compose.yml -f docker-compose.apps.yml -f docker-compose.production.yml config --quiet
    if ($LASTEXITCODE -ne 0) { throw 'Docker Compose production configuration is invalid.' }

    $rendered = (& docker compose -f docker-compose.yml -f docker-compose.apps.yml -f docker-compose.production.yml config) -join "`n"
    if ($LASTEXITCODE -ne 0) { throw 'Could not render production Compose configuration.' }
    if ($rendered -match '(?m)^\s{2}(mailpit|payment-simulator):\s*$') { throw 'Development-only services leaked into the production profile.' }
    if ($rendered -match '0\.0\.0\.0:\d+->') { throw 'A production port is bound to all host interfaces.' }
}
finally {
    Pop-Location
}

Write-Host 'Production configuration gate passed.' -ForegroundColor Green
