@echo off
rem Mo trang cai dat: khoa AI mien phi, bot Telegram, tram Google.
cd /d "%~dp0"
node backend\tro-ly\cai-dat.mjs
if errorlevel 1 pause
