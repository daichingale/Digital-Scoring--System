# デジタル採点システム - 管理者向けガイド

## 目次

1. [セットアップ](#セットアップ)
2. [環境変数の設定](#環境変数の設定)
3. [ユーザー管理](#ユーザー管理)
4. [セキュリティ設定](#セキュリティ設定)
5. [トラブルシューティング](#トラブルシューティング)
6. [パフォーマンス最適化](#パフォーマンス最適化)
7. [バックアップと復元](#バックアップと復元)

## セットアップ

### 必要な環境

- Node.js 18以上
- Python 3.9以上（レイアウト自動検出機能用）
- PostgreSQL または MySQL（本番環境推奨）

### インストール手順

1. **リポジトリのクローン**
   ```bash
   git clone <repository-url>
   cd デジタル採点
   ```

2. **依存関係のインストール**
   ```bash
   npm install
   cd backend
   python -m venv venv
   source venv/bin/activate  # Windows: venv\Scripts\activate
   pip install -r requirements.txt
   ```

3. **環境変数の設定**
   `.env.local`ファイルを作成し、必要な環境変数を設定（後述）

4. **データベースのセットアップ**（本番環境の場合）
   ```bash
   # PostgreSQLの場合
   createdb scoring_system
   npm run migrate
   ```

5. **開発サーバーの起動**
   ```bash
   npm run dev
   # 別ターミナルで
   cd backend
   python main.py
   ```

## 環境変数の設定

### 必須の環境変数

`.env.local`ファイルに以下を設定：

```env
# NextAuth設定
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=<生成されたシークレット>

# データベース（本番環境）
DATABASE_URL=postgresql://user:password@localhost:5432/scoring_system

# 管理者アカウント
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD_HASH=<bcryptハッシュ>

# 暗号化キー
ENCRYPTION_KEY=<生成された暗号化キー>

# OCR API（オプション）
GOOGLE_CLOUD_VISION_API_KEY=<APIキー>
AWS_ACCESS_KEY_ID=<アクセスキー>
AWS_SECRET_ACCESS_KEY=<シークレットキー>
```

### 環境変数の生成

#### 1. NextAuth Secret
```bash
node scripts/generate-nextauth-secret.js
```

#### 2. パスワードハッシュ
```bash
node scripts/generate-password-hash.js
# パスワードを入力
```

#### 3. 暗号化キー
```bash
node scripts/generate-encryption-key.js
```

### オプションの環境変数

```env
# レート制限
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# ファイルアップロード
MAX_FILE_SIZE_MB=10
ALLOWED_FILE_TYPES=image/jpeg,image/png,image/webp,application/pdf

# ログレベル
LOG_LEVEL=info
```

## ユーザー管理

### 管理者アカウントの作成

1. `.env.local`に`ADMIN_EMAIL`と`ADMIN_PASSWORD_HASH`を設定
2. アプリケーションにログイン
3. 管理者権限でアクセス可能な機能を使用

### ユーザーの追加（将来的な実装）

現在は管理者アカウントのみサポートしています。将来的には以下の機能を追加予定：
- ユーザー登録API
- ロールベースアクセス制御（RBAC）
- ユーザー管理画面

## セキュリティ設定

### 1. HTTPSの有効化

本番環境では必ずHTTPSを使用してください：

```env
NEXTAUTH_URL=https://your-domain.com
```

### 2. セキュリティヘッダー

`next.config.js`でセキュリティヘッダーを設定：

```javascript
const securityHeaders = [
  {
    key: 'X-DNS-Prefetch-Control',
    value: 'on'
  },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload'
  },
  {
    key: 'X-Frame-Options',
    value: 'SAMEORIGIN'
  },
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff'
  },
  {
    key: 'X-XSS-Protection',
    value: '1; mode=block'
  },
  {
    key: 'Referrer-Policy',
    value: 'origin-when-cross-origin'
  }
];
```

### 3. レート制限

APIエンドポイントにレート制限を設定：

```typescript
// app/api/ocr/route.ts
import { checkRateLimit } from '@/app/lib/security/rateLimiter';

export async function POST(request: NextRequest) {
  const userId = session?.user?.id || 'anonymous';
  const allowed = await checkRateLimit(userId, 'ocr');
  if (!allowed) {
    return NextResponse.json(
      { error: 'レート制限に達しました。しばらく待ってから再試行してください。' },
      { status: 429 }
    );
  }
  // ...
}
```

### 4. ファイルアップロードの検証

`app/lib/security/fileUpload.ts`でファイル検証を実装：

- ファイルサイズのチェック
- ファイルタイプの検証
- マルウェアスキャン（オプション）

## トラブルシューティング

### ログインできない

1. **環境変数の確認**
   - `ADMIN_EMAIL`と`ADMIN_PASSWORD_HASH`が正しく設定されているか
   - `NEXTAUTH_SECRET`が設定されているか

2. **パスワードハッシュの再生成**
   ```bash
   node scripts/generate-password-hash.js
   ```

3. **ブラウザのキャッシュをクリア**
   - 開発者ツールでApplication > Storage > Clear site data

### OCRが動作しない

1. **OCRプロバイダーの確認**
   - 設定ページでOCRプロバイダーを確認
   - Tesseract.js（クライアントサイド）の場合は、ブラウザのコンソールでエラーを確認

2. **APIキーの確認**（Google Cloud Vision / AWS Textract使用時）
   - 環境変数にAPIキーが正しく設定されているか
   - APIキーに適切な権限があるか

3. **ネットワークエラー**
   - ファイアウォールやプロキシの設定を確認
   - CORSエラーが発生していないか

### 画像がアップロードできない

1. **ファイルサイズの確認**
   - 最大ファイルサイズ（デフォルト: 10MB）を超えていないか

2. **ファイル形式の確認**
   - 対応形式: JPEG, PNG, WebP, GIF, PDF

3. **ブラウザのコンソールでエラーを確認**

### レイアウト自動検出が動作しない

1. **Pythonバックエンドの確認**
   ```bash
   cd backend
   python main.py
   # エラーメッセージを確認
   ```

2. **依存関係の確認**
   ```bash
   pip install -r requirements.txt
   ```

3. **OpenCVのインストール確認**
   ```bash
   python -c "import cv2; print(cv2.__version__)"
   ```

## パフォーマンス最適化

### 1. 画像の最適化

- アップロード前に画像をリサイズ
- WebP形式の使用を推奨

### 2. データベースのインデックス

本番環境では、以下のカラムにインデックスを追加：

```sql
CREATE INDEX idx_results_class_name ON results(className);
CREATE INDEX idx_results_test_name ON results(testName);
CREATE INDEX idx_results_scored_at ON results(scoredAt);
```

### 3. キャッシュの設定

Next.jsのキャッシュ設定を最適化：

```javascript
// next.config.js
module.exports = {
  images: {
    formats: ['image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200],
  },
};
```

### 4. バッチ処理の最適化

大量の画像を処理する場合：
- 「一括OCR処理」機能を使用
- 処理を一時停止/再開してリソースを管理

## バックアップと復元

### 手動バックアップ

1. **JSON形式でエクスポート**
   - 設定ページの「データバックアップ」セクションから
   - すべてのデータ（結果、テンプレート、レイアウト）をバックアップ

2. **CSV形式でエクスポート**
   - 結果データのみをバックアップ

### 自動バックアップ

- 設定ページで「自動バックアップ」を有効化
- 指定した間隔（分）で自動的にバックアップ
- 最新10件までローカルストレージに保存

### 復元

1. 設定ページの「バックアップから復元」セクション
2. JSONファイルを選択
3. 確認ダイアログで「OK」をクリック

**注意**: 復元時は既存のデータが上書きされます。

## ログとモニタリング

### ログの確認

- **開発環境**: ブラウザのコンソールとターミナル
- **本番環境**: ログファイルまたはログ管理サービス（例: CloudWatch, Datadog）

### 監視項目

- APIレスポンスタイム
- エラー率
- OCR処理時間
- ストレージ使用量

## アップデート

### アップデート手順

1. **リポジトリを更新**
   ```bash
   git pull origin main
   ```

2. **依存関係を更新**
   ```bash
   npm install
   cd backend
   pip install -r requirements.txt
   ```

3. **データベースマイグレーション**（必要な場合）
   ```bash
   npm run migrate
   ```

4. **アプリケーションを再起動**

## サポート

問題が発生した場合：

1. **ログを確認**: エラーメッセージを確認
2. **ドキュメントを参照**: このガイドとユーザーマニュアル
3. **GitHub Issues**: バグレポートや機能要望を投稿


