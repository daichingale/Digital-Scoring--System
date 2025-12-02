/**
 * 認証設定のテスト用エンドポイント
 * 開発環境でのみ使用
 */

import { NextResponse } from 'next/server';

export async function GET() {
  if (process.env.NODE_ENV !== 'development') {
    return NextResponse.json({ error: 'Not available in production' }, { status: 403 });
  }

  return NextResponse.json({
    hasNextAuthSecret: !!process.env.NEXTAUTH_SECRET,
    hasAdminEmail: !!process.env.ADMIN_EMAIL,
    hasAdminPasswordHash: !!process.env.ADMIN_PASSWORD_HASH,
    adminEmail: process.env.ADMIN_EMAIL || 'not set',
    passwordHashLength: process.env.ADMIN_PASSWORD_HASH?.length || 0,
    encryptionKey: !!process.env.ENCRYPTION_KEY,
  });
}


