# セットアップガイド - ログイン問題の解決

## ログインできない場合の確認手順

### 1. 環境変数の確認

開発サーバーを起動した状態で、以下のURLにアクセスして環境変数が正しく読み込まれているか確認してください：

```
http://localhost:3000/api/auth/test
```

以下の項目がすべて `true` になっていることを確認してください：
- `hasNextAuthSecret`: true
- `hasAdminEmail`: true
- `hasAdminPasswordHash`: true
- `passwordHashLength`: 60（bcryptハッシュは60文字）

### 2. パスワードハッシュの再生成

パスワードハッシュが正しく生成されていない可能性があります。以下のコマンドで再生成してください：

```bash
# パスワードを指定してハッシュを生成
node scripts/generate-password-hash.js your_password
```

出力されたハッシュを `.env.local` の `ADMIN_PASSWORD_HASH` に設定してください。

**重要**: ハッシュは `$2a$10$` で始まる60文字の文字列である必要があります。

### 3. ログイン情報の確認

`.env.local` ファイルで以下の情報を確認してください：

```env
ADMIN_EMAIL=trombonedaidai@gmail.com
ADMIN_PASSWORD_HASH=$2a$10$...（60文字のハッシュ）
```

ログイン時は：
- **メールアドレス**: `trombonedaidai@gmail.com`（ADMIN_EMAILの値）
- **パスワード**: ハッシュを生成した際に使用した元のパスワード

### 4. 開発サーバーの再起動

環境変数を変更した後は、**必ず開発サーバーを再起動**してください：

```bash
# Ctrl+C で停止してから
npm run dev
```

### 5. ブラウザのコンソールを確認

ログイン試行時に、ブラウザの開発者ツール（F12）のコンソールタブでエラーメッセージを確認してください。

### 6. サーバーログを確認

ターミナルのサーバーログで、以下のようなデバッグ情報が表示されます：

```
Auth config: { hasEmail: true, hasPasswordHash: true, email: '...' }
Login attempt: { email: '...', userFound: true, hasPasswordHash: true }
Password verification: { isValid: true/false }
```

## よくある問題と解決方法

### 問題1: "メールアドレスまたはパスワードが正しくありません"

**原因**: 
- パスワードハッシュが正しく生成されていない
- ログイン時に使用しているパスワードが、ハッシュ生成時に使用したパスワードと異なる

**解決方法**:
1. パスワードハッシュを再生成
2. `.env.local` を更新
3. 開発サーバーを再起動
4. ハッシュ生成時に使用したパスワードでログイン

### 問題2: 環境変数が読み込まれない

**原因**: 
- `.env.local` ファイルがプロジェクトルートにない
- ファイル名が間違っている（`.env` や `.env.local.txt` など）

**解決方法**:
1. プロジェクトルート（`package.json` がある場所）に `.env.local` ファイルがあることを確認
2. ファイル名が正確に `.env.local` であることを確認（拡張子なし）

### 問題3: NextAuth Secret エラー

**原因**: 
- `NEXTAUTH_SECRET` が設定されていない

**解決方法**:
```bash
node scripts/generate-nextauth-secret.js
```
出力された値を `.env.local` に設定

## クイックセットアップ（初回のみ）

```bash
# 1. 必要なキーを生成
node scripts/generate-nextauth-secret.js
node scripts/generate-encryption-key.js
node scripts/generate-password-hash.js your_password

# 2. .env.local ファイルを作成（プロジェクトルートに）
# 生成された値をコピーして設定

# 3. 開発サーバーを起動
npm run dev

# 4. ログイン
# メールアドレス: ADMIN_EMAIL の値
# パスワード: ハッシュ生成時に使用したパスワード
```

## テスト用アカウント（開発環境のみ）

開発環境では、以下のデフォルトアカウントも使用できます（環境変数が設定されていない場合）：

- メールアドレス: `admin@example.com`
- パスワード: 環境変数で設定したパスワード

**注意**: 本番環境では必ず環境変数を設定してください。


