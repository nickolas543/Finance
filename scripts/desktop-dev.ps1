# Abre Finanzas Claras en su ventana de escritorio (Tauri) en modo desarrollo.
# Agrega cargo al PATH por si la terminal se abrió antes de instalar Rust.
$cargo = Join-Path $env:USERPROFILE '.cargo\bin'
if (-not ($env:PATH -split ';' | Where-Object { $_ -eq $cargo })) { $env:PATH = "$cargo;$env:PATH" }
Set-Location (Join-Path $PSScriptRoot '..')
npm run desktop:dev
