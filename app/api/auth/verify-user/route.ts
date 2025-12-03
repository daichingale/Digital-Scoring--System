/**
 * クライアントサイドからユーザー認証を検証するAPI
 * IndexedDBにアクセスできないサーバーサイドの代替手段
 */
import { NextRequest, NextResponse } from 'next/server';
import { verifyUserPassword } from '@/app/lib/db/users';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      );
    }

    // 注意: サーバーサイドではIndexedDBにアクセスできないため、
    // このAPIはクライアントサイドから呼び出される必要がある
    // 現在の実装では、環境変数の管理者アカウントのみサポート
    const user = await verifyUserPassword(email, password);

    if (!user) {
      return NextResponse.json(
        { error: 'Invalid credentials' },
        { status: 401 }
      );
    }

    return NextResponse.json({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });
  } catch (error) {
    console.error('Verify user error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}


