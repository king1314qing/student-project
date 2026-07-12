[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$postgresDataDir = Join-Path $projectRoot '.local-postgres'
$postgresPort = 5433
$postgresUser = 'student_app'
$postgresDatabase = 'student_management'
$localDatabaseUrl = "postgresql://${postgresUser}@127.0.0.1:${postgresPort}/${postgresDatabase}?schema=public"

function Find-PostgresBinary {
  $candidates = @(
    $env:POSTGRES_BIN,
    'D:\SQL\bin',
    'C:\Program Files\PostgreSQL\18\bin',
    'C:\Program Files\PostgreSQL\17\bin',
    'C:\Program Files\PostgreSQL\16\bin'
  ) | Where-Object { $_ -and (Test-Path (Join-Path $_ 'pg_ctl.exe')) }

  return $candidates | Select-Object -First 1
}

function Test-PostgresReady {
  param([string]$BinPath)
  & (Join-Path $BinPath 'pg_isready.exe') -h 127.0.0.1 -p $postgresPort -U $postgresUser *> $null
  return $LASTEXITCODE -eq 0
}

Push-Location $projectRoot
try {
  if (-not (Test-Path '.env')) {
    Copy-Item '.env.example' '.env'
    (Get-Content '.env') -replace '^DATABASE_URL=.*', "DATABASE_URL=$localDatabaseUrl" |
      Set-Content -Encoding utf8 '.env'
    Write-Host 'Created .env from .env.example. Replace the JWT secrets before non-development use.' -ForegroundColor Yellow
  }

  $postgresBin = Find-PostgresBinary
  if (-not $postgresBin) {
    throw 'PostgreSQL tools were not found. Install PostgreSQL, set POSTGRES_BIN, or use Docker Compose.'
  }

  if (-not (Test-Path (Join-Path $postgresDataDir 'PG_VERSION'))) {
    Write-Host 'Initializing isolated development PostgreSQL cluster...'
    & (Join-Path $postgresBin 'initdb.exe') -D $postgresDataDir -U $postgresUser --auth=trust --encoding=UTF8
  }

  if (-not (Test-PostgresReady $postgresBin)) {
    Write-Host "Starting development PostgreSQL on 127.0.0.1:$postgresPort..."
    & (Join-Path $postgresBin 'pg_ctl.exe') -D $postgresDataDir -l (Join-Path $postgresDataDir 'server.log') -o "-p $postgresPort -h 127.0.0.1" start
  }

  if (-not (Test-PostgresReady $postgresBin)) {
    throw 'PostgreSQL did not start. Check .local-postgres/server.log.'
  }

  $databaseExists = & (Join-Path $postgresBin 'psql.exe') -w -h 127.0.0.1 -p $postgresPort -U $postgresUser -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$postgresDatabase'"
  if ($databaseExists -notmatch '1') {
    & (Join-Path $postgresBin 'createdb.exe') -h 127.0.0.1 -p $postgresPort -U $postgresUser $postgresDatabase
  }

  if (-not (Test-Path 'node_modules')) {
    npm.cmd install
  }
  npm.cmd run db:generate
  npm.cmd run db:migrate -- --skip-generate
  npm.cmd run db:seed
  npm.cmd run dev
}
finally {
  Pop-Location
}
