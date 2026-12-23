# Cria no OBS o perfil e a cena "Toco Meet" (janela do Toco em 1280x720). Nao mexe em outras cenas.
$ErrorActionPreference = 'Stop'
if (Get-Process obs64 -ErrorAction SilentlyContinue) { Write-Output 'Feche o OBS antes.'; exit 1 }
$obs = Join-Path $env:APPDATA 'obs-studio'; $utf8 = New-Object Text.UTF8Encoding $false
foreach ($d in 'basic\profiles\Toco_Meet', 'basic\scenes') { New-Item -ItemType Directory -Force (Join-Path $obs $d) | Out-Null }
$user = Join-Path $obs 'user.ini'
if (-not (Test-Path $user)) { [IO.File]::WriteAllText($user, "[General]`r`nFirstRun=true`r`n`r`n[Basic]`r`nProfile=Toco Meet`r`nProfileDir=Toco_Meet`r`nSceneCollection=Toco Meet`r`nSceneCollectionFile=Toco_Meet`r`n", $utf8) }
[IO.File]::WriteAllText((Join-Path $obs 'basic\profiles\Toco_Meet\basic.ini'), "[General]`r`nName=Toco Meet`r`n`r`n[Video]`r`nBaseCX=1280`r`nBaseCY=720`r`nOutputCX=1280`r`nOutputCY=720`r`nFPSType=0`r`nFPSCommon=30`r`n", $utf8)
Copy-Item (Join-Path $PSScriptRoot 'cena-obs.json') (Join-Path $obs 'basic\scenes\Toco_Meet.json') -Force
Write-Output 'Cena Toco Meet pronta.'
