@echo off
echo Starting AIRNotes Backend...
cd /d "%~dp0"
uvicorn main:app --reload --port 8000
