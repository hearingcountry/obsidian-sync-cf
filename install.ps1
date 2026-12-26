$ErrorActionPreference = 'Stop'
$dest = Join-Path $env:LOCALAPPDATA 'RuangCatatan'
New-Item -ItemType Directory -Path $dest -Force | Out-Null
Copy-Item -LiteralPath "$PSScriptRoot\sync.mjs" -Destination $dest -Force
if (!(Test-Path "$dest\private")) {
 Move-Item -LiteralPath "$PSScriptRoot\private" -Destination "$dest\private"
 New-Item -ItemType Junction -Path "$PSScriptRoot\private" -Target "$dest\private" | Out-Null
}
$node = (Get-Command node.exe).Source
$shell = New-Object -ComObject WScript.Shell
$startup = [Environment]::GetFolderPath('Startup')
$shortcut = $shell.CreateShortcut("$startup\Ruang Catatan Sync.lnk")
$shortcut.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
$shortcut.Arguments = "-NoProfile -WindowStyle Hidden -Command ""Start-Process -WindowStyle Hidden -FilePath '$node' -ArgumentList 'sync.mjs' -WorkingDirectory '$dest'"""
$shortcut.WorkingDirectory = $dest
$shortcut.WindowStyle = 7
$shortcut.Save()
$desk = [Environment]::GetFolderPath('Desktop')
$open = $shell.CreateShortcut("$dest\Buka Ruang Catatan.lnk")
$open.TargetPath = $shortcut.TargetPath
$open.Arguments = "-NoProfile -WindowStyle Hidden -Command ""Set-Clipboard -Value (Get-Content -Raw '$dest\private\key.txt').Trim(); Start-Process (Get-Content -Raw '$dest\private\url.txt').Trim()"""
$open.WorkingDirectory = $dest
$open.Save()
if (!(Test-Path "$desk\Buka Ruang Catatan.lnk")) {Copy-Item "$dest\Buka Ruang Catatan.lnk" -Destination $desk}
Start-Process -FilePath "$startup\Ruang Catatan Sync.lnk" -WindowStyle Hidden
Write-Output $desk
