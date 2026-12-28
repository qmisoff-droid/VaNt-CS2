[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$ErrorActionPreference='SilentlyContinue'
function first($paths){foreach($p in $paths){if($p -and (Test-Path -LiteralPath $p -PathType Leaf)){return (Get-Item -LiteralPath $p).FullName}};return ''}
$steam=first @($env:V_STEAM,(Get-ItemProperty HKCU:\Software\Valve\Steam).SteamExe,"${env:ProgramFiles(x86)}\Steam\steam.exe")
$cs=''
$ac=first @($env:V_AC,"$env:ProgramFiles\FACEIT AC\faceitclient.exe","$env:ProgramFiles\FACEIT Anti-Cheat\faceitclient.exe","$env:ProgramFiles\FACEIT AC\faceitac.exe")
$running=@(Get-Process|ForEach-Object {$_.Name.ToLower()})
$user=(Get-ItemProperty 'HKCU:\Software\Valve\Steam\ActiveProcess').ActiveUser
$hw=@()
if($env:V_FULL -eq '1'){
 $hw+=@(Get-CimInstance Win32_OperatingSystem|ForEach-Object {"$($_.Caption) $($_.Version)"})
 $hw+=@(Get-CimInstance Win32_Processor|ForEach-Object {$_.Name})
 $hw+=@(Get-CimInstance Win32_ComputerSystem|ForEach-Object {"RAM  $([math]::Round($_.TotalPhysicalMemory/1GB,1)) GB"})
 $hw+=@(Get-CimInstance Win32_VideoController|ForEach-Object {"$($_.Name)  /  $($_.DriverVersion)";if($_.AdapterRAM -gt 0 -and $_.AdapterRAM -lt 4294000000){"VRAM (WMI) $([math]::Round($_.AdapterRAM/1GB,1)) GB"};if($_.CurrentHorizontalResolution){"$($_.CurrentHorizontalResolution) x $($_.CurrentVerticalResolution)  /  $($_.CurrentRefreshRate) Hz"}})
 $hw+=@(Get-CimInstance Win32_DiskDrive|ForEach-Object {"$($_.Model)  /  $([math]::Round($_.Size/1GB)) GB"})
}
@{user=[string]$user;paths=@($steam,$cs,$ac);active=@(($running -contains 'steam'),($running -contains 'cs2'),(($running -contains 'faceitclient') -or ($running -contains 'faceitac')));hw=$hw}|ConvertTo-Json -Compress
