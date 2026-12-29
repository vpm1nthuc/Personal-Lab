# Chạy trợ lý mỗi ngày bằng Task Scheduler của Windows. Chạy file này một lần; thêm -Go để gỡ.
#   powershell -ExecutionPolicy Bypass -File agent\cai-lich.ps1 -Gio 07:30
#   powershell -ExecutionPolicy Bypass -File agent\cai-lich.ps1 -Go
param([string]$Gio = '07:30', [switch]$Go)
$ErrorActionPreference = 'Stop'
$ten = 'Personal Lab - Tro ly hang ngay'
if ($Go) { Unregister-ScheduledTask -TaskName $ten -Confirm:$false; Write-Output 'Da go lich.'; exit }
$repo = Split-Path $PSScriptRoot -Parent
$node = (Get-Command node).Source
# conhost --headless: khong hien cua so den khi chay.
$viec = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\conhost.exe" -Argument "--headless `"$node`" `"$repo\agent\run.mjs`" all" -WorkingDirectory $repo
$luc = New-ScheduledTaskTrigger -Daily -At $Gio
# StartWhenAvailable: may tat luc hen thi chay ngay khi bat lai.
$cach = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 1) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $ten -Action $viec -Trigger $luc -Settings $cach -Description 'Tim viec, soan ho so nhap va tom tat cong nghe. Khong tu gui ho so cho cong ty.' -Force | Out-Null
Write-Output "Da dat lich $Gio moi ngay. Go bang: agent\cai-lich.ps1 -Go"
