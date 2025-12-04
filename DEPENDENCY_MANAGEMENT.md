# 依存関係管理ガイド

このプロジェクトでは、依存関係の更新を自動化しながら、安全性と安定性を確保するための戦略を実装しています。

## 📋 管理戦略

### 自動更新のレベル

1. **パッチバージョン** (`1.0.0` → `1.0.1`)
   - ✅ セキュリティパッチ
   - ✅ バグ修正
   - ⚠️ 基本的に安全だが、テストは必須

2. **マイナーバージョン** (`1.0.0` → `1.1.0`)
   - ⚠️ 新機能追加
   - ⚠️ 後方互換性は維持されることが多い
   - 📝 手動レビュー推奨

3. **メジャーバージョン** (`1.0.0` → `2.0.0`)
   - ⚠️ 破壊的変更の可能性が高い
   - 🔒 必須レビュー
   - 📝 マイグレーションガイドの確認必須

## 🛠️ 使用ツール

### 1. Dependabot

GitHubが提供する自動依存関係更新ツール。

**設定ファイル**: `.github/dependabot.yml`

**機能**:
- 週1回、依存関係の更新をチェック
- 更新が利用可能な場合、自動的にPRを作成
- セキュリティ脆弱性の通知

**動作**:
- 毎週月曜日 9:00 にチェック
- 同時に最大10個のPRを作成
- メジャーバージョンアップは除外（手動対応）

### 2. GitHub Actions CI/CD

自動テストとビルド検証。

**設定ファイル**: `.github/workflows/ci.yml`

**実行内容**:
- フロントエンド: Lint、型チェック、ビルド
- バックエンド: Lint、テスト（実装後）
- 依存関係の脆弱性チェック
- セキュリティスキャン

**重要**: すべてのPRはCIが成功しないとマージできません。

## 📦 依存関係の種類

### Node.js (npm)

- **ロックファイル**: `package-lock.json`（必ずコミット）
- **管理方法**: セマンティックバージョニング (`^`, `~`)
- **自動更新**: Dependabotが監視

**ロックファイルの更新**:
```bash
npm install
git add package-lock.json
git commit -m "chore: update package-lock.json"
```

### Python (pip)

- **要件ファイル**: `backend/requirements.txt`
- **ロックファイル**: 将来的に `requirements.lock` を検討
- **管理方法**: バージョン固定推奨（セキュリティアップデートのため）

**依存関係の追加**:
```bash
cd backend
pip install package-name==1.2.3
pip freeze > requirements.txt
```

## 🔄 更新フロー

### 通常の更新（Dependabot経由）

1. **DependabotがPRを作成**
   - タイトル: `chore(deps): bump package-name from 1.0.0 to 1.0.1`
   - 自動的にCIが実行される

2. **CIの結果を確認**
   - ✅ すべて成功: マージ可能
   - ❌ 失敗: 原因を調査

3. **手動テスト（推奨）**
   ```bash
   # ローカルでテスト
   git checkout dependabot/...
   npm install
   npm run dev
   # 動作確認
   ```

4. **マージ**
   - パッチバージョン: 自動マージ（設定済み）
   - マイナー/メジャー: 手動レビュー後にマージ

### 手動更新

重要なパッケージ（Next.js、React、FastAPIなど）は手動で更新することもできます。

```bash
# Node.js
npm update package-name
npm audit fix  # セキュリティ修正

# Python
cd backend
pip install --upgrade package-name
pip freeze > requirements.txt
```

## 🚨 セキュリティアップデート

### 自動対応

1. **GitHub Security Advisories**
   - 脆弱性が検出されると自動的にPRを作成
   - 優先度: High / Critical

2. **npm audit / pip-audit**
   - CIで自動実行
   - レポートを生成

### 手動対応

```bash
# Node.js
npm audit
npm audit fix  # 自動修正を試行

# Python
cd backend
pip install pip-audit
pip-audit --requirement requirements.txt
```

## ⚠️ 注意事項

### 更新時のチェックリスト

- [ ] CHANGELOG.md を確認
- [ ] 破壊的変更の有無を確認
- [ ] ローカル環境でテスト
- [ ] CIが成功することを確認
- [ ] 本番環境での影響を検討

### 避けるべきこと

❌ **ロックファイルを無視しない**
- `package-lock.json` は必ずコミット

❌ **一度に多数のメジャーアップデート**
- 1つずつ、慎重に更新

❌ **テストなしでのマージ**
- 必ずCIを確認

❌ **本番環境での直接更新**
- 必ず開発環境で検証してから

## 📊 監視

### 定期的な確認

1. **週次**: DependabotのPRを確認
2. **月次**: セキュリティレポートを確認
3. **四半期**: メジャーバージョンアップデートを検討

### アラート

- GitHub: Securityタブで脆弱性を監視
- Dependabot: PR通知を受け取る
- CI: 失敗時に通知を受け取る

## 🔧 トラブルシューティング

### 依存関係の競合

```bash
# Node.js
npm ls  # 依存関係ツリーを表示
npm dedupe  # 重複を解消

# Python
pip list --outdated  # 更新可能なパッケージを確認
```

### ビルドエラー

1. ロックファイルを削除して再生成
   ```bash
   rm package-lock.json
   npm install
   ```

2. node_modulesをクリーンアップ
   ```bash
   rm -rf node_modules
   npm install
   ```

### Python環境の問題

```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

## 📚 参考リンク

- [Dependabot公式ドキュメント](https://docs.github.com/en/code-security/dependabot)
- [npm semver](https://docs.npmjs.com/about-semantic-versioning)
- [Python Package Index](https://pypi.org/)

## 💡 ベストプラクティス

1. **定期的な更新**: 週1回のチェックを習慣化
2. **段階的な更新**: 一度に全部ではなく、少しずつ
3. **テストの徹底**: 自動テスト + 手動テスト
4. **ドキュメント**: 変更内容を記録
5. **コミュニケーション**: チームに更新内容を共有


