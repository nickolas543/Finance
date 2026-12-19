# Compila el APK para celulares ARM64 y lo firma con la llave de ~/.finance-keys.
# Resultado: release\Finance-<versión>.apk
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$env:JAVA_HOME = 'C:\Program Files\Microsoft\jdk-17.0.21.103-hotspot'
$env:ANDROID_HOME = 'C:\Android\Sdk'
$env:NDK_HOME = 'C:\Android\Sdk\ndk\29.0.14206865'
$env:PATH = "$env:USERPROFILE\.cargo\bin;$env:JAVA_HOME\bin;$env:PATH"
$bt = 'C:\Android\Sdk\build-tools\36.0.0'

Push-Location $root
try {
  npx tauri android build --apk --target aarch64
  if ($LASTEXITCODE) { throw 'Falló la compilación del APK' }

  $props = @{}
  Get-Content 'src-tauri\gen\android\keystore.properties' | ForEach-Object { $k, $v = $_ -split '=', 2; $props[$k] = $v }
  $version = (Get-Content 'src-tauri\tauri.conf.json' | ConvertFrom-Json).version
  $in = (Get-ChildItem -Recurse 'src-tauri\gen\android\app\build\outputs\apk' -Filter *.apk | Sort-Object LastWriteTime | Select-Object -Last 1).FullName
  New-Item -ItemType Directory -Force 'release' | Out-Null
  $aligned = 'release\aligned.apk'
  $out = "release\Finance-$version.apk"
  & "$bt\zipalign.exe" -f -p 4 $in $aligned
  $env:FIN_KS_PASS = $props['password']
  & "$bt\apksigner.bat" sign --ks $props['storeFile'] --ks-key-alias $props['keyAlias'] --ks-pass env:FIN_KS_PASS --key-pass env:FIN_KS_PASS --out $out $aligned
  Remove-Item Env:FIN_KS_PASS, $aligned
  & "$bt\apksigner.bat" verify $out
  if ($LASTEXITCODE) { throw 'La firma no se pudo verificar' }
  Write-Host "Listo: $out"
} finally {
  # Cierra el proceso de Gradle que queda en segundo plano.
  & "$root\src-tauri\gen\android\gradlew.bat" -p "$root\src-tauri\gen\android" --stop | Out-Null
  Pop-Location
}
