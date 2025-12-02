/**
 * NextAuth.jsのシークレットキーを生成するスクリプト
 * 使用方法: node scripts/generate-nextauth-secret.js
 */

const crypto = require('crypto');

const secret = crypto.randomBytes(32).toString('base64');

console.log('\nNextAuth Secret:');
console.log(secret);
console.log('\n.env.localに以下を追加してください:');
console.log(`NEXTAUTH_SECRET=${secret}\n`);


