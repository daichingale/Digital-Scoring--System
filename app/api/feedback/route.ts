import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';

/**
 * フィードバック送信API
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    const body = await request.json();
    const { type, message, userAgent, timestamp } = body;

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return NextResponse.json(
        { error: 'フィードバック内容を入力してください' },
        { status: 400 }
      );
    }

    // フィードバックをログに記録（本番環境ではデータベースに保存）
    console.log('Feedback received:', {
      userId: session?.user?.email || 'anonymous',
      type,
      message: message.substring(0, 500), // 最初の500文字のみ
      userAgent,
      timestamp,
      ip: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown',
    });

    // 本番環境では、ここでデータベースに保存するか、外部サービス（例: Sentry, LogRocket）に送信
    // 例: await saveFeedbackToDatabase({ userId, type, message, ... });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Feedback API error:', error);
    return NextResponse.json(
      { error: 'フィードバックの送信に失敗しました' },
      { status: 500 }
    );
  }
}


