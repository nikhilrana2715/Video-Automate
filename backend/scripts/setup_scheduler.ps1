$TaskName = "AutomaticVideoDailyUpload"
$BatPath = "d:\Editor\Antigravity IDE\Automatic Video\backend\scripts\run_daily.bat"

$Action = New-ScheduledTaskAction -Execute "cmd.exe" -Argument "/c `"$BatPath`"" -WorkingDirectory "d:\Editor\Antigravity IDE\Automatic Video"
$Trigger = New-ScheduledTaskTrigger -Daily -At "07:30AM"
$Settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable

Register-ScheduledTask -TaskName $TaskName -Action $Action -Trigger $Trigger -Settings $Settings -Description "Daily 7:30 AM AI Video Generation and Upload to Facebook, YouTube, and Kick" -Force
Write-Host "Scheduled Task '$TaskName' registered to run daily at 7:30 AM."
