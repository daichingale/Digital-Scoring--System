/**
 * サーバーサイドOCR実装
 * Google Cloud Vision API または AWS Textract を使用
 */

export interface OCRResult {
  text: string;
  confidence: number;
}

/**
 * Google Cloud Vision APIを使用したOCR
 */
export async function recognizeTextWithGoogleCloud(
  imageBase64: string
): Promise<OCRResult> {
  const apiKey = process.env.GOOGLE_CLOUD_VISION_API_KEY;
  
  if (!apiKey) {
    throw new Error('GOOGLE_CLOUD_VISION_API_KEYが設定されていません');
  }

  const response = await fetch(
    `https://vision.googleapis.com/v1/images:annotate?key=${apiKey}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          {
            image: {
              content: imageBase64,
            },
            features: [
              {
                type: 'TEXT_DETECTION',
              },
            ],
            imageContext: {
              languageHints: ['ja'],
            },
          },
        ],
      }),
    }
  );

  if (!response.ok) {
    throw new Error('Google Cloud Vision API呼び出しに失敗しました');
  }

  const data = await response.json();
  const textAnnotation = data.responses[0]?.textAnnotations?.[0];

  if (!textAnnotation) {
    return { text: '', confidence: 0 };
  }

  return {
    text: textAnnotation.description || '',
    confidence: 1.0, // Google Cloud Vision APIは信頼度を返さないため1.0を返す
  };
}

/**
 * AWS Textractを使用したOCR
 */
export async function recognizeTextWithAWS(
  imageBase64: string
): Promise<OCRResult> {
  // AWS Textractの実装
  // 注意: 実際の実装ではAWS SDKを使用
  throw new Error('AWS Textractの実装は未完了です');
}


