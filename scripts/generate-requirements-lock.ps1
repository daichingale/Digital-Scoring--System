# PowerShell版: Pythonの依存関係ロックファイルを生成
# 使用例: .\scripts\generate-requirements-lock.ps1

$ErrorActionPreference = "Stop"

$backendDir = Join-Path $PSScriptRoot "..\backend"
Set-Location $backendDir

Write-Host "🔍 現在の依存関係を確認中..." -ForegroundColor Cyan

# pip-toolsをインストール（なければ）
try {
    pip-compile --version | Out-Null
    Write-Host "✅ pip-toolsは既にインストールされています" -ForegroundColor Green
} catch {
    Write-Host "📦 pip-toolsをインストール中..." -ForegroundColor Yellow
    pip install pip-tools
}

Write-Host "🔒 requirements.lockを生成中..." -ForegroundColor Cyan
pip-compile --output-file=requirements.lock requirements.txt

if (Test-Path "requirements.lock") {
    Write-Host "✅ requirements.lockを生成しました" -ForegroundColor Green
    Write-Host "📝 内容を確認してください:" -ForegroundColor Cyan
    Get-Content requirements.lock -Head 20
} else {
    Write-Host "❌ requirements.lockの生成に失敗しました" -ForegroundColor Red
    exit 1
}


