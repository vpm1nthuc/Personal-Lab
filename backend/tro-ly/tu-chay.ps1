# Bat hoac tat viec tu mo tro ly khi dang nhap Windows. Chi them mot loi tat vao thu muc Startup cua ban, khong can quyen quan tri.
#   powershell -ExecutionPolicy Bypass -File backend\tro-ly\tu-chay.ps1        (bat)
#   powershell -ExecutionPolicy Bypass -File backend\tro-ly\tu-chay.ps1 -Go    (tat)
param([switch]$Go)
$ErrorActionPreference = 'Stop'
$loiTat = Join-Path ([Environment]::GetFolderPath('Startup')) 'Personal Lab - Tro ly.lnk'
if ($Go) { if (Test-Path $loiTat) { Remove-Item $loiTat }; Write-Output 'Da tat.'; exit }
$repo = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$l = (New-Object -ComObject WScript.Shell).CreateShortcut($loiTat)
# conhost --headless: khong hien cua so den.
$l.TargetPath = "$env:SystemRoot\System32\conhost.exe"
$l.Arguments = "--headless `"$((Get-Command node).Source)`" `"$repo\backend\tro-ly\truc.mjs`""
$l.WorkingDirectory = $repo
$l.Save()
Write-Output 'Da bat.'
