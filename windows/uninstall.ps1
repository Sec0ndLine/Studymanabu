# LoreCraft fuer den aktuellen Benutzer entfernen. Deine Daten (%APPDATA%\studycraft) bleiben erhalten,
# ausser du gibst -RemoveData an.
#
#   powershell -ExecutionPolicy Bypass -File "%LOCALAPPDATA%\Programs\LoreCraft\uninstall.ps1"

param(
  [string]$InstallDir = (Join-Path $env:LOCALAPPDATA 'Programs\LoreCraft'),
  [string]$StartMenuDir = (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'),
  [string]$StartupDir = (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Startup'),
  [switch]$RemoveData
)
$ErrorActionPreference = 'Stop'

# laufenden LoreCraft-Server aus diesem Ordner beenden (nur diesen, keine anderen node-Prozesse)
$server = Join-Path $InstallDir 'server.js'
Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -and $_.CommandLine.Contains($server) } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

foreach ($lnk in (Join-Path $StartMenuDir 'LoreCraft.lnk'), (Join-Path $StartupDir 'LoreCraft (Hintergrund).lnk'), (Join-Path $StartMenuDir 'Studymanabu.lnk'), (Join-Path $StartupDir 'Studymanabu (Hintergrund).lnk'), (Join-Path $StartMenuDir 'Merkbaum.lnk'), (Join-Path $StartupDir 'Merkbaum (Hintergrund).lnk')) {
  if (Test-Path $lnk) { Remove-Item -Force $lnk }
}

$bin = Join-Path $InstallDir 'bin'
$key = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment', $true)
$raw = [string]$key.GetValue('Path', '', [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)
$entries = @($raw -split ';' | Where-Object { $_ })
if ($entries -contains $bin) {
  $key.SetValue('Path', (($entries | Where-Object { $_ -ne $bin }) -join ';'), [Microsoft.Win32.RegistryValueKind]::ExpandString)
  [Environment]::SetEnvironmentVariable('MERKBAUM_INSTALL', '1', 'User')
  [Environment]::SetEnvironmentVariable('MERKBAUM_INSTALL', $null, 'User')
}
$key.Close()

if (Test-Path $InstallDir) {
  # das Skript liegt selbst im Ordner: erst alles andere, dann den Ordner verzoegert loeschen
  Get-ChildItem -Force $InstallDir | Where-Object { $_.Name -ne 'uninstall.ps1' } | Remove-Item -Recurse -Force
  Start-Process -WindowStyle Hidden -FilePath 'cmd.exe' -ArgumentList '/c', "ping -n 2 127.0.0.1 >nul & rmdir /s /q `"$InstallDir`""
}

$data = Join-Path $env:APPDATA 'studycraft'
if ($RemoveData -and (Test-Path $data)) {
  Remove-Item -Recurse -Force $data
  Write-Host 'Daten geloescht.'
} else {
  Write-Host "Deine Daten bleiben erhalten: $data"
}
Write-Host 'LoreCraft wurde entfernt.' -ForegroundColor Green
