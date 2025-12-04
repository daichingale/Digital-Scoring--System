# デジタル採点システム

高速で高品質なデジタル採点システム。Smarkyや百問繚乱の課題を解決することを目指しています。

## 特徴

- ✅ **高品質なOCR**: サーバーサイドOCR（Google Cloud Vision API / AWS Textract）とクライアントサイドOCR（Tesseract.js）のハイブリッド対応
- ✅ **高速な画像読み込み**: 仮想スクロール、遅延読み込み、画像最適化
- ✅ **カスタマイズ可能なショートカット**: すべての操作をショートカットで実行可能
- ✅ **オフライン対応**: IndexedDBによるデータ永続化、クライアントサイドOCR
- ✅ **パフォーマンス最適化**: Web Workers、メモ化、仮想スクロール
- 🔒 **セキュリティ**: 認証・認可、データ暗号化、監査ログ、レート制限、入力検証

## 技術スタック

- **フロントエンド**: Next.js 14 (App Router), React 18, TypeScript
- **スタイリング**: TailwindCSS
- **状態管理**: Zustand
- **OCR**: Tesseract.js (クライアント), Google Cloud Vision API / AWS Textract (サーバー)
- **ストレージ**: IndexedDB (idb)
- **ショートカット**: react-hotkeys-hook
- **仮想スクロール**: @tanstack/react-virtual

詳細は [TECH_STACK.md](./TECH_STACK.md) を参照してください。

## 進捗管理

実装状況の詳細なチェックリストは [CHECKLIST.md](./CHECKLIST.md) を参照してください。

## セットアップ

### 必要な環境

- Node.js 18以上
- npm または yarn

### インストール

```bash
# 依存関係のインストール
npm install

# 開発サーバーの起動
npm run dev
```

ブラウザで [http://localhost:3000](http://localhost:3000) を開いてください。

### 環境変数の設定

`.env.local`ファイルを作成し、以下の環境変数を設定してください：

#### 必須（セキュリティ）

```bash
# NextAuth.js シークレットキー（生成スクリプトを使用）
node scripts/generate-nextauth-secret.js
# 出力された値をコピーして以下に設定
NEXTAUTH_SECRET=your_generated_secret

# 暗号化キー（生成スクリプトを使用）
node scripts/generate-encryption-key.js
# 出力された値をコピーして以下に設定
ENCRYPTION_KEY=your_generated_key

# 管理者アカウント
ADMIN_EMAIL=admin@example.com
# パスワードハッシュ（生成スクリプトを使用）
node scripts/generate-password-hash.js your_password
# 出力された値をコピーして以下に設定
ADMIN_PASSWORD_HASH=your_bcrypt_hash
```

#### オプション（OCR）

```env
# Google Cloud Vision API
GOOGLE_CLOUD_VISION_API_KEY=your_api_key

# または AWS Textract
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
AWS_REGION=ap-northeast-1
```

#### オプション（CORS）

```env
ALLOWED_ORIGINS=https://yourdomain.com,https://app.yourdomain.com
```

**重要**: `.env.local`ファイルはGitにコミットしないでください（`.gitignore`に含まれています）。

## プロジェクト構造

```
app/
  ├── (routes)/          # ルートページ
  ├── api/               # API Routes
  ├── components/        # Reactコンポーネント
  ├── hooks/             # カスタムフック
  ├── lib/               # ユーティリティ関数
  └── store/             # Zustandストア
```

## セキュリティ機能

このシステムは生徒の個人情報を扱うため、以下のセキュリティ機能を実装しています：

- **認証・認可**: NextAuth.jsによるJWT認証、ロールベースアクセス制御
- **データ暗号化**: AES-GCMによる暗号化（保存時・転送時）
- **入力検証**: Zodによるスキーマ検証、XSS対策
- **レート制限**: API呼び出しの頻度制限（DoS攻撃対策）
- **監査ログ**: すべてのセキュリティイベントの記録
- **セキュリティヘッダー**: HSTS、CSP、XSS Protectionなど
- **セキュアなファイルアップロード**: ファイル検証、マルウェア検出

詳細は [SECURITY.md](./SECURITY.md) を参照してください。

## 依存関係管理

このプロジェクトでは、依存関係の更新を自動化しながら安全性を確保しています。

### 自動更新システム

- **Dependabot**: GitHubが自動的に依存関係を監視し、更新PRを作成
- **CI/CD**: すべての依存関係更新は自動テストを実行
- **セキュリティスキャン**: 脆弱性を自動検出

### 更新レベル

- **パッチ更新** (`1.0.0` → `1.0.1`): 自動マージ可能
- **マイナー更新** (`1.0.0` → `1.1.0`): 手動レビュー
- **メジャー更新** (`1.0.0` → `2.0.0`): 必須レビュー

### 便利なコマンド

```bash
# 依存関係の状態を確認
npm run deps:check              # Node.js
npm run deps:python-check       # Python

# セキュリティ監査
npm run deps:audit              # Node.js
npm run deps:python-audit       # Python
```

詳細は [DEPENDENCY_MANAGEMENT.md](./DEPENDENCY_MANAGEMENT.md) を参照してください。

## 開発状況

- [x] プロジェクト初期化
- [x] 画像アップロード機能
- [x] OCR統合
- [x] 採点UI
- [x] ショートカット機能
- [x] 設定画面
- [x] セキュリティ機能（認証、暗号化、監査ログ）
- [ ] パフォーマンス最適化（仮想スクロール）
- [ ] データベース統合（本番環境用）

## ライセンス

MIT

