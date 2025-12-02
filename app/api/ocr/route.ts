import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { recognizeTextWithGoogleCloud } from '@/app/lib/ocr/server';
import { checkRateLimit, ocrRateLimiter, getClientIP } from '@/app/lib/security/rateLimit';
import { fileUploadSchema } from '@/app/lib/security/validation';
import { logServerAuditEvent, AuditEventType } from '@/app/lib/security/audit';
import { sanitizeFileName } from '@/app/lib/security/validation';
import { preprocessImageForOCR, imageToBase64 } from '@/app/lib/image/preprocess';

export async function POST(request: NextRequest) {
  try {
    // 認証チェック
    const session = await getServerSession(authOptions);
    if (!session) {
      await logServerAuditEvent(
        AuditEventType.UNAUTHORIZED_ACCESS,
        null,
        'api/ocr',
        'unauthorized_access',
        getClientIP(request),
        request.headers.get('user-agent') || undefined,
        {},
        false,
        '認証が必要です'
      );
      return NextResponse.json(
        { error: '認証が必要です' },
        { status: 401 }
      );
    }

    // レート制限チェック
    const ip = getClientIP(request);
    const rateLimitKey = `ocr:${session.user?.id || ip}`;
    const rateLimit = await checkRateLimit(ocrRateLimiter, rateLimitKey);

    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: 'リクエストが多すぎます',
          retryAfter: Math.ceil((rateLimit.msBeforeNext || 60000) / 1000),
        },
        { status: 429 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('image') as File;

    if (!file) {
      return NextResponse.json(
        { error: '画像ファイルが提供されていません' },
        { status: 400 }
      );
    }

    // 入力検証
    const validation = fileUploadSchema.safeParse({ file });
    if (!validation.success) {
      await logServerAuditEvent(
        AuditEventType.UNAUTHORIZED_ACCESS,
        session.user?.id || null,
        'api/ocr',
        'invalid_file',
        ip,
        request.headers.get('user-agent') || undefined,
        { errors: validation.error.errors },
        false,
        '無効なファイル形式'
      );
      return NextResponse.json(
        { error: '無効なファイル形式です', details: validation.error.errors },
        { status: 400 }
      );
    }

    // ファイル名のサニタイゼーション
    const sanitizedName = sanitizeFileName(file.name);

    // ファイルをBase64に変換
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const base64 = buffer.toString('base64');

    // OCR処理
    const result = await recognizeTextWithGoogleCloud(base64);

    // 監査ログ
    await logServerAuditEvent(
      AuditEventType.OCR_EXECUTION,
      session.user?.id || null,
      'api/ocr',
      'ocr_success',
      ip,
      request.headers.get('user-agent') || undefined,
      { fileName: sanitizedName, fileSize: file.size },
      true
    );

    // 座標情報も含めて返す
    return NextResponse.json({
      text: result.text,
      confidence: result.confidence,
      annotations: result.annotations || [],
    });
  } catch (error) {
    console.error('OCR API Error:', error);
    
    const session = await getServerSession(authOptions);
    await logServerAuditEvent(
      AuditEventType.OCR_EXECUTION,
      session?.user?.id || null,
      'api/ocr',
      'ocr_error',
      getClientIP(request),
      request.headers.get('user-agent') || undefined,
      {},
      false,
      String(error)
    );

    return NextResponse.json(
      { error: 'OCR処理に失敗しました', details: String(error) },
      { status: 500 }
    );
  }
}
