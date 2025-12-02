/**
 * 暗号化キーを生成するスクリプト
 * 使用方法: node scripts/generate-encryption-key.js
 */

const crypto = require('crypto');

const key = crypto.randomBytes(32).toString('base64');

console.log('\n暗号化キー:');
console.log(key);
console.log('\n.env.localに以下を追加してください:');
console.log(`ENCRYPTION_KEY=${key}\n`);


