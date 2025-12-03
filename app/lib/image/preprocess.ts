/**
 * OCR前処理用の画像処理ユーティリティ
 * コントラスト調整、ノイズ除去、二値化
 */

import sharp from 'sharp';

export interface PreprocessOptions {
  contrast?: number; // コントラスト調整 (1.0 = 変更なし, 1.5 = 50%増加)
  brightness?: number; // 明度調整 (1.0 = 変更なし, 1.2 = 20%増加)
  denoise?: boolean; // ノイズ除去を有効化
  threshold?: number; // 二値化の閾値 (0-255, デフォルト: 自動)
  autoThreshold?: boolean; // 自動閾値計算（Otsu法など）
}

/**
 * 画像をOCR前処理する
 * @param imageBuffer 画像のバッファ
 * @param options 前処理オプション
 * @returns 処理済み画像のバッファ
 */
export async function preprocessImageForOCR(
  imageBuffer: Buffer,
  options: PreprocessOptions = {}
): Promise<Buffer> {
  const {
    contrast = 1.2,
    brightness = 1.0,
    denoise = true,
    threshold,
    autoThreshold = true,
  } = options;

  let processed = sharp(imageBuffer);

  // グレースケールに変換（OCRにはグレースケールが最適）
  processed = processed.greyscale();

  // コントラスト調整
  if (contrast !== 1.0) {
    // Sharpのlinear関数でコントラストを調整
    // contrast = 1.0 の場合は変更なし
    // contrast > 1.0 の場合はコントラストを上げる
    const intercept = 128 * (1 - contrast);
    processed = processed.linear(contrast, intercept);
  }

  // 明度調整
  if (brightness !== 1.0) {
    // 明度調整はlinear関数で実現
    const intercept = 128 * (1 - brightness);
    processed = processed.linear(brightness, intercept);
  }

  // ノイズ除去（メディアンフィルタ）
  if (denoise) {
    // Sharpのメディアンフィルタでノイズ除去
    // 小さなノイズを除去するために、3x3のカーネルを使用
    processed = processed.median(3);
  }

  // 二値化処理
  if (threshold !== undefined || autoThreshold) {
    // 二値化のための画像データを取得
    const { data, info } = await processed.raw().toBuffer({ resolveWithObject: true });

    let thresholdValue: number;

    if (threshold !== undefined) {
      thresholdValue = threshold;
    } else if (autoThreshold) {
      // Otsu法で自動閾値を計算
      thresholdValue = calculateOtsuThreshold(data, info.width, info.height);
    } else {
      thresholdValue = 128; // デフォルト値
    }

    // 二値化を適用
    const binaryData = Buffer.alloc(data.length);
    for (let i = 0; i < data.length; i++) {
      binaryData[i] = data[i] >= thresholdValue ? 255 : 0;
    }

    // 二値化された画像をSharpオブジェクトに変換
    processed = sharp(binaryData, {
      raw: {
        width: info.width,
        height: info.height,
        channels: 1,
      },
    });
  }

  // PNG形式で出力（透明度なし、圧縮なしで最高品質）
  return await processed.png({ compressionLevel: 0, quality: 100 }).toBuffer();
}

/**
 * Otsu法で自動閾値を計算
 * @param data 画像データ（グレースケール）
 * @param width 画像の幅
 * @param height 画像の高さ
 * @returns 最適な閾値 (0-255)
 */
function calculateOtsuThreshold(data: Buffer, width: number, height: number): number {
  // ヒストグラムを計算
  const histogram = new Array(256).fill(0);
  const totalPixels = width * height;

  for (let i = 0; i < data.length; i++) {
    histogram[data[i]]++;
  }

  // Otsu法で最適な閾値を計算
  let sum = 0;
  for (let i = 0; i < 256; i++) {
    sum += i * histogram[i];
  }

  let sumB = 0;
  let wB = 0;
  let wF = 0;
  let maxVariance = 0;
  let threshold = 0;

  for (let i = 0; i < 256; i++) {
    wB += histogram[i];
    if (wB === 0) continue;

    wF = totalPixels - wB;
    if (wF === 0) break;

    sumB += i * histogram[i];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;

    const variance = wB * wF * (mB - mF) * (mB - mF);

    if (variance > maxVariance) {
      maxVariance = variance;
      threshold = i;
    }
  }

  return threshold;
}

/**
 * 画像をBase64エンコードする
 */
export async function imageToBase64(imageBuffer: Buffer): Promise<string> {
  return imageBuffer.toString('base64');
}

/**
 * Base64文字列から画像バッファに変換
 */
export function base64ToImageBuffer(base64: string): Buffer {
  // data:image/...;base64, のプレフィックスを除去
  const base64Data = base64.replace(/^data:image\/\w+;base64,/, '');
  return Buffer.from(base64Data, 'base64');
}


