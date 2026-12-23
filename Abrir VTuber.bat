@echo off
cd /d "%~dp0"
if not exist node_modules call npm install
start "" /min cmd /c "timeout /t 3 >nul & start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" --profile-directory=Default http://localhost:5190"
echo VTuber rodando em http://localhost:5190  (feche esta janela para desligar)
call npm run dev
pause
