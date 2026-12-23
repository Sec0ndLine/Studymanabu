# LoreCraft fuer den aktuellen Windows-Benutzer installieren (keine Admin-Rechte noetig).
#
#   powershell -ExecutionPolicy Bypass -File windows\install.ps1 [-Autostart] [-NoPath]
#
# Legt an:
#   %LOCALAPPDATA%\Programs\LoreCraft     Programmdateien
#   Startmenue-Eintrag "LoreCraft"        oeffnet LoreCraft im eigenen App-Fenster
#   Befehl "studycraft" im Benutzer-PATH   (abschaltbar mit -NoPath)
#   -Autostart: startet den LoreCraft-Server unsichtbar bei der Anmeldung
# Deine Daten liegen getrennt davon in %APPDATA%\studycraft und bleiben bei Updates erhalten.

param(
  [string]$InstallDir = (Join-Path $env:LOCALAPPDATA 'Programs\LoreCraft'),
  [string]$StartMenuDir = (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'),
  [string]$StartupDir = (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Startup'),
  [switch]$Autostart,
  [switch]$NoPath
)
$ErrorActionPreference = 'Stop'

# --- Node.js pruefen ---
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Write-Host 'Node.js wurde nicht gefunden.' -ForegroundColor Red
  Write-Host 'Installieren mit:  winget install OpenJS.NodeJS.LTS   (oder von https://nodejs.org)'
  Write-Host 'Danach ein neues Terminal oeffnen und dieses Skript erneut starten.'
  exit 1
}
$ver = (& $node.Source -p 'process.versions.node').Trim()
$parts = $ver.Split('.')
if ([int]$parts[0] -lt 22 -or ([int]$parts[0] -eq 22 -and [int]$parts[1] -lt 13)) {
  Write-Host "LoreCraft braucht Node.js 22.13 oder neuer (gefunden: $ver)." -ForegroundColor Red
  Write-Host 'Aktualisieren mit:  winget upgrade OpenJS.NodeJS.LTS'
  exit 1
}
$nodeExe = $node.Source

# --- Bis 1.10.0 hiess die App Studymanabu ---
# Die alte Kopie mit ihrem eigenen Skript entfernen: Programmdateien, Verknuepfungen, PATH-Eintrag. Ohne -RemoveData, die Daten bleiben.
$old = Join-Path $env:LOCALAPPDATA 'Programs\Studymanabu'
$oldUninstall = Join-Path $old 'uninstall.ps1'
if ($old -ne $InstallDir -and (Test-Path $oldUninstall)) {
  # Laeuft die alte App noch, bleibt sie ganz stehen: ihr Entfernen-Skript wuerde den Server hart beenden.
  $oldServer = Join-Path $old 'server.js'
  $oldRuns = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -and $_.CommandLine.Contains($oldServer) }
  if ($oldRuns) {
    Write-Host 'Studymanabu laeuft noch und bleibt deshalb installiert. Schliesse die App und starte dieses Skript erneut.' -ForegroundColor Yellow
  } else {
    & $oldUninstall -InstallDir $old -StartMenuDir $StartMenuDir -StartupDir $StartupDir
  }
}

# --- Dateien kopieren ---
$src = Split-Path -Parent $PSScriptRoot
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
if (Test-Path (Join-Path $InstallDir 'public')) { Remove-Item -Recurse -Force (Join-Path $InstallDir 'public') }
Copy-Item -Recurse -Force (Join-Path $src 'public') $InstallDir
foreach ($f in 'server.js', 'ai.js', 'package.json', 'README.md') { Copy-Item -Force (Join-Path $src $f) $InstallDir }
New-Item -ItemType Directory -Force -Path (Join-Path $InstallDir 'bin') | Out-Null
Copy-Item -Force (Join-Path $src 'bin\studycraft.cmd') (Join-Path $InstallDir 'bin')
Copy-Item -Force (Join-Path $PSScriptRoot 'studycraft.ico') $InstallDir
Copy-Item -Force (Join-Path $PSScriptRoot 'uninstall.ps1') $InstallDir
$icon = Join-Path $InstallDir 'studycraft.ico'
$server = Join-Path $InstallDir 'server.js'

# --- Verknuepfungen ---
$shell = New-Object -ComObject WScript.Shell
function New-Shortcut($path, $arguments, $description) {
  $lnk = $shell.CreateShortcut($path)
  $lnk.TargetPath = $nodeExe
  $lnk.Arguments = $arguments
  $lnk.WorkingDirectory = $InstallDir
  $lnk.IconLocation = "$icon,0"
  $lnk.WindowStyle = 7          # minimiert: das Konsolenfenster ist der laufende Server
  $lnk.Description = $description
  $lnk.Save()
}
New-Item -ItemType Directory -Force -Path $StartMenuDir | Out-Null
New-Shortcut (Join-Path $StartMenuDir 'LoreCraft.lnk') "`"$server`" --app" 'Notizen, unendliches Canvas und Karteikarten'

$startupLnk = Join-Path $StartupDir 'LoreCraft (Hintergrund).lnk'
if ($Autostart) {
  New-Item -ItemType Directory -Force -Path $StartupDir | Out-Null
  New-Shortcut $startupLnk "`"$server`"" 'Startet den LoreCraft-Server bei der Anmeldung'
} elseif (Test-Path $startupLnk) {
  Remove-Item -Force $startupLnk
}

# --- Befehl "studycraft" im PATH ---
if (-not $NoPath) {
  # raw registry value: keeps %VARIABLES% in other PATH entries unexpanded and the REG_EXPAND_SZ type
  $bin = Join-Path $InstallDir 'bin'
  $key = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment', $true)
  $raw = [string]$key.GetValue('Path', '', [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)
  $entries = @($raw -split ';' | Where-Object { $_ })
  if ($entries -notcontains $bin) {
    $key.SetValue('Path', (($entries + $bin) -join ';'), [Microsoft.Win32.RegistryValueKind]::ExpandString)
    # tell Explorer and new terminals that the environment changed
    [Environment]::SetEnvironmentVariable('MERKBAUM_INSTALL', '1', 'User')
    [Environment]::SetEnvironmentVariable('MERKBAUM_INSTALL', $null, 'User')
    Write-Host "Befehl 'studycraft' eingerichtet (in neuen Terminals verfuegbar)."
  }
  $key.Close()
}

Write-Host ''
Write-Host "LoreCraft ist installiert in $InstallDir" -ForegroundColor Green
Write-Host 'Starten: Startmenue -> LoreCraft   oder im Terminal: studycraft'
Write-Host "Deine Daten: $(Join-Path $env:APPDATA 'studycraft')"
if ($Autostart) { Write-Host 'Autostart ist eingeschaltet.' }
