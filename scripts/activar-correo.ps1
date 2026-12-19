# Enciende los correos de Finance (confirmar cuenta y recuperar contraseña) usando Gmail.
# Pide la contraseña de aplicación aquí mismo; va directo a Supabase y no se guarda en ningún archivo.
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
Write-Host 'Contraseña de aplicación de financee0611@gmail.com (16 letras, no la clave normal).'
Write-Host 'Se crea en https://myaccount.google.com/apppasswords con la verificación en dos pasos activa.'
$secure = Read-Host 'Pégala aquí (no se verá)' -AsSecureString
$plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)) -replace '\s', ''
if ($plain.Length -ne 16) { throw 'Debe tener 16 letras. No se cambió nada.' }
try {
  $env:GMAIL_APP_PASSWORD = $plain
  Write-Host 'Supabase mostrará los cambios y preguntará si los aplica: responde y.'
  npx supabase config push
  if ($LASTEXITCODE) { throw 'Supabase no aceptó el cambio.' }
  Write-Host 'Si respondiste y, los correos ya están encendidos. Prueba "Olvidé mi contraseña" en la app.'
} finally { Remove-Item Env:GMAIL_APP_PASSWORD; $plain = $null }
