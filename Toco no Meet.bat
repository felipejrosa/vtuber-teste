@echo off
rem Abre o Toco com a webcam ligada e o OBS com a camera virtual. No Meet, escolha "OBS Virtual Camera".
start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" --profile-directory=Default --app=https://felipejrosa.github.io/vtuber-teste/?meet#meet --window-size=1280,760
timeout /t 4 >nul
tasklist /fi "imagename eq obs64.exe" | find /i "obs64.exe" >nul && exit /b
cd /d "C:\Program Files\obs-studio\bin\64bit"
start "" obs64.exe --profile "Toco Meet" --collection "Toco Meet" --scene "Toco" --startvirtualcam
