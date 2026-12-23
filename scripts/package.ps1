[CmdletBinding()]
param([switch]$Offline, [string]$Tag)
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
$previousFlags = $env:RUSTFLAGS
try {
    $version = (Get-Content tauri.conf.json -Raw | ConvertFrom-Json).version
    $manifest = Get-Content Cargo.toml -Raw
    if ($manifest -notmatch '(?m)^version\s*=\s*"([^"]+)"' -or $Matches[1] -ne $version) {
        throw 'Cargo.toml and tauri.conf.json versions differ'
    }
    if ($Tag -and $Tag -cne "v$version") { throw "Expected tag v$version" }
    if (!$Offline) {
        npm.cmd ci
        if ($LASTEXITCODE) { throw 'npm ci failed' }
    }
    node build.mjs
    if ($LASTEXITCODE) { throw 'Frontend build failed' }
    $env:RUSTFLAGS = '-C target-feature=+crt-static'
    $buildArgs = @('build','--locked','--release')
    if ($Offline) { $buildArgs += '--offline' }
    cargo @buildArgs
    if ($LASTEXITCODE) { throw 'Cargo build failed' }
    $target = if ($env:CARGO_TARGET_DIR) { $env:CARGO_TARGET_DIR } else { 'target' }
    $binary = Join-Path $target 'release/practice-tomato.exe'
    $bytes = [IO.File]::ReadAllBytes((Resolve-Path $binary).Path)
    if ([BitConverter]::ToUInt16($bytes, [BitConverter]::ToInt32($bytes,60)+4) -ne 0x8664) {
        throw 'Expected Windows x64 executable'
    }
    $name = 'gongkao-checkin-windows-x64.exe'
    New-Item -ItemType Directory -Force release | Out-Null
    Copy-Item $binary "release/$name" -Force
    $hash = (Get-FileHash "release/$name" -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $name" | Set-Content release/SHA256SUMS.txt -Encoding ascii
    Write-Output "v$version  $hash  release/$name"
} finally {
    $env:RUSTFLAGS = $previousFlags
    Pop-Location
}
