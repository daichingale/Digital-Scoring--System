/**
 * 管理者パスワードのハッシュを生成するスクリプト
 * 使用方法: node scripts/generate-password-hash.js your_password
 */

const bcrypt = require('bcryptjs');

const password = process.argv[2];

if (!password) {
  console.error('使用方法: node scripts/generate-password-hash.js <password>');
  process.exit(1);
}

bcrypt.hash(password, 10, (err, hash) => {
  if (err) {
    console.error('エラー:', err);
    process.exit(1);
  }
  console.log('\nパスワードハッシュ:');
  console.log(hash);
  console.log('\n.env.localに以下を追加してください:');
  console.log(`ADMIN_PASSWORD_HASH=${hash}\n`);
});


