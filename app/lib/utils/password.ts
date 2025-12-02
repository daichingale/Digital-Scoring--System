/**
 * パスワードハッシュ化ユーティリティ
 * 管理者パスワードのハッシュ生成用
 */

import bcrypt from 'bcryptjs';

/**
 * パスワードをハッシュ化
 */
export async function hashPassword(password: string): Promise<string> {
  return await bcrypt.hash(password, 10);
}

/**
 * パスワードを検証
 */
export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return await bcrypt.compare(password, hash);
}

/**
 * パスワードハッシュを生成（開発用スクリプト）
 * 使用方法: node -e "require('./app/lib/utils/password').generateHash('your_password').then(console.log)"
 */
export async function generateHash(password: string): Promise<string> {
  const hash = await hashPassword(password);
  console.log('Password hash:', hash);
  return hash;
}


