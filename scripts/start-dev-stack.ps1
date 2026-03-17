param(
    [switch]$SkipMigrate,
    [switch]$CheckOnly
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

$repoRoot = Split-Path -Parent $PSScriptRoot
$apiEnvPath = Join-Path $repoRoot "apps\api\.env"
$apiEnvExamplePath = Join-Path $repoRoot "apps\api\.env.example"

function Write-Step([string]$Message) {
    Write-Host ""
    Write-Host "==> $Message" -ForegroundColor Cyan
}

function Get-EnvValue([string]$Path, [string]$Name) {
    foreach ($line in Get-Content -Path $Path) {
        if ($line -match "^\s*$([regex]::Escape($Name))\s*=\s*(.+?)\s*$") {
            $value = $Matches[1].Trim()
            if (
                ($value.StartsWith('"') -and $value.EndsWith('"')) -or
                ($value.StartsWith("'") -and $value.EndsWith("'"))
            ) {
                return $value.Substring(1, $value.Length - 2)
            }

            return $value
        }
    }

    return $null
}

function Test-TcpEndpoint([string]$TargetHost, [int]$Port, [int]$Attempts = 10) {
    for ($attempt = 1; $attempt -le $Attempts; $attempt++) {
        $client = $null

        try {
            $client = [System.Net.Sockets.TcpClient]::new()
            $async = $client.BeginConnect($TargetHost, $Port, $null, $null)
            $connected = $async.AsyncWaitHandle.WaitOne(1000)

            if ($connected -and $client.Connected) {
                $client.EndConnect($async)
                return $true
            }
        } catch {
        } finally {
            if ($null -ne $client) {
                $client.Dispose()
            }
        }

        Start-Sleep -Seconds 1
    }

    return $false
}

function Ensure-ApiEnvFile {
    if (Test-Path -Path $apiEnvPath) {
        return
    }

    Copy-Item -Path $apiEnvExamplePath -Destination $apiEnvPath
    Write-Host "Created apps\api\.env from .env.example." -ForegroundColor Yellow
}

function Ensure-PostgresReachable([string]$DatabaseUrl) {
    $uri = [Uri]($DatabaseUrl -replace '^postgres(ql)?://', 'http://')
    $hostName = $uri.Host
    $port = if ($uri.Port -gt 0) { $uri.Port } else { 5432 }
    $isLocalHost = $hostName -in @("localhost", "127.0.0.1")

    if ($isLocalHost) {
        $postgresServices = @(Get-Service -Name "*postgres*" -ErrorAction SilentlyContinue)

        if ($postgresServices.Count -gt 0) {
            foreach ($service in $postgresServices) {
                if ($service.Status -eq "Running") {
                    continue
                }

                try {
                    Write-Host "Starting Windows service $($service.Name)..." -ForegroundColor Yellow
                    Start-Service -InputObject $service
                } catch {
                    Write-Host "Could not start service $($service.Name): $($_.Exception.Message)" -ForegroundColor Yellow
                }
            }
        }
    }

    if (Test-TcpEndpoint -TargetHost $hostName -Port $port -Attempts 12) {
        return
    }

    if ($isLocalHost) {
        throw "No se pudo conectar a PostgreSQL en ${hostName}:${port}. Instala/inicia PostgreSQL nativo y ajusta DATABASE_URL en apps\api\.env si corresponde."
    }

    throw "No se pudo conectar a PostgreSQL en ${hostName}:${port}. Revisa DATABASE_URL en apps\api\.env y confirma que la instancia remota exista y sea accesible."
}

Set-Location $repoRoot

Write-Step "Preparing API environment"
Ensure-ApiEnvFile

$databaseUrl = Get-EnvValue -Path $apiEnvPath -Name "DATABASE_URL"

if ([string]::IsNullOrWhiteSpace($databaseUrl)) {
    throw "DATABASE_URL no esta configurada en apps\api\.env."
}

Write-Step "Checking PostgreSQL availability"
Ensure-PostgresReachable -DatabaseUrl $databaseUrl

if (-not $SkipMigrate) {
    Write-Step "Applying Prisma migrations"
    pnpm --filter @aerobitacora/api db:migrate

    if ($LASTEXITCODE -ne 0) {
        throw "Prisma migration failed."
    }
}

if ($CheckOnly) {
    Write-Step "Stack check completed"
    Write-Host "PostgreSQL reachable and Prisma migration step completed." -ForegroundColor Green
    exit 0
}

Write-Step "Starting web + api"
pnpm dev:web
