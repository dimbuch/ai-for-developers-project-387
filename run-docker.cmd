@echo off
chcp 65001 >nul
REM Script for building and running Docker container with calendar

echo Building Docker image...
docker build -t calendar-app .
if %errorlevel% neq 0 (
    echo Error: Docker build failed
    exit /b %errorlevel%
)

echo Starting container on port 3000...
docker run --rm -p 3000:3000 calendar-app

