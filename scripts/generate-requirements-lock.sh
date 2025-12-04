#!/bin/bash
# Pythonの依存関係ロックファイルを生成
# 使用例: ./scripts/generate-requirements-lock.sh

set -e

cd "$(dirname "$0")/../backend"

echo "🔍 現在の依存関係を確認中..."

# pip-toolsをインストール（なければ）
if ! command -v pip-compile &> /dev/null; then
    echo "📦 pip-toolsをインストール中..."
    pip install pip-tools
fi

echo "🔒 requirements.lockを生成中..."
pip-compile --output-file=requirements.lock requirements.txt

echo "✅ requirements.lockを生成しました"
echo "📝 内容を確認してください:"
head -20 requirements.lock


