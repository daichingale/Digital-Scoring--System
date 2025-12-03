/**
 * 画像品質評価結果
 */
export interface ImageQualityResult {
  score: number; // 0-100のスコア
  sharpness: number; // 鮮明度 (0-100)
  brightness: number; // 明るさ (0-100)
  contrast: number; // コントラスト (0-100)
  recommendations: string[]; // 推奨改善点
}

/**
 * 画像の品質を評価
 */
export async function assessImageQuality(file: File): Promise<ImageQualityResult> {
  return new Promise((resolve) => {
    // Next.js 環境での互換性を考慮し、Image コンストラクタではなく createElement を使用
    const img = document.createElement('img');
    const url = URL.createObjectURL(file);
    
    img.onload = () => {
      URL.revokeObjectURL(url);
      
      // キャンバスを作成して画像を描画
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({
          score: 0,
          sharpness: 0,
          brightness: 0,
          contrast: 0,
          recommendations: ['画像の読み込みに失敗しました'],
        });
        return;
      }

      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);

      // 画像データを取得
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      // 鮮明度の計算（Laplacian variance）
      const sharpness = calculateSharpness(imageData);

      // 明るさの計算（平均輝度）
      let totalBrightness = 0;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const brightness = (r + g + b) / 3;
        totalBrightness += brightness;
      }
      const avgBrightness = (totalBrightness / (data.length / 4)) / 255 * 100;

      // コントラストの計算（標準偏差）
      const contrast = calculateContrast(imageData);

      // 推奨改善点を生成
      const recommendations: string[] = [];
      if (sharpness < 30) {
        recommendations.push('画像がぼやけています。より鮮明な画像を使用してください。');
      }
      if (avgBrightness < 20) {
        recommendations.push('画像が暗すぎます。明るさを調整してください。');
      } else if (avgBrightness > 80) {
        recommendations.push('画像が明るすぎます。明るさを調整してください。');
      }
      if (contrast < 20) {
        recommendations.push('コントラストが低すぎます。コントラストを上げてください。');
      }

      // 総合スコアを計算
      const score = Math.round(
        (sharpness * 0.5 + avgBrightness * 0.2 + contrast * 0.3) * 0.8 +
        (recommendations.length === 0 ? 20 : 0)
      );

      resolve({
        score: Math.max(0, Math.min(100, score)),
        sharpness: Math.round(sharpness),
        brightness: Math.round(avgBrightness),
        contrast: Math.round(contrast),
        recommendations,
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({
        score: 0,
        sharpness: 0,
        brightness: 0,
        contrast: 0,
        recommendations: ['画像の読み込みに失敗しました'],
      });
    };

    img.src = url;
  });
}

/**
 * 鮮明度を計算（Laplacian variance）
 */
function calculateSharpness(imageData: ImageData): number {
  const data = imageData.data;
  const width = imageData.width;
  const height = imageData.height;
  
  // グレースケールに変換
  const gray: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    gray.push((r + g + b) / 3);
  }

  // Laplacian kernel
  let laplacianSum = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const laplacian =
        Math.abs(
          gray[idx] * 4 -
          gray[(y - 1) * width + x] -
          gray[(y + 1) * width + x] -
          gray[y * width + (x - 1)] -
          gray[y * width + (x + 1)]
        );
      laplacianSum += laplacian;
    }
  }

  const variance = laplacianSum / ((width - 2) * (height - 2));
  
  // 0-100のスコアに正規化（経験的な閾値を使用）
  return Math.min(100, (variance / 100) * 100);
}

/**
 * コントラストを計算（標準偏差）
 */
function calculateContrast(imageData: ImageData): number {
  const data = imageData.data;
  
  // グレースケールに変換して平均を計算
  const gray: number[] = [];
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const brightness = (r + g + b) / 3;
    gray.push(brightness);
    sum += brightness;
  }

  const mean = sum / gray.length;

  // 標準偏差を計算
  let variance = 0;
  for (const value of gray) {
    variance += Math.pow(value - mean, 2);
  }
  const stdDev = Math.sqrt(variance / gray.length);

  // 0-100のスコアに正規化
  return Math.min(100, (stdDev / 128) * 100);
}

/**
 * 画像の自動補正（クライアントサイド）
 */
export async function autoCorrectImage(file: File): Promise<File> {
  return new Promise((resolve) => {
    // Next.js 環境での互換性を考慮し、Image コンストラクタではなく createElement を使用
    const img = document.createElement('img');
    const url = URL.createObjectURL(file);
    
    img.onload = () => {
      URL.revokeObjectURL(url);
      
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      // 明るさとコントラストの自動調整
      let minBrightness = 255;
      let maxBrightness = 0;
      
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const brightness = (r + g + b) / 3;
        minBrightness = Math.min(minBrightness, brightness);
        maxBrightness = Math.max(maxBrightness, brightness);
      }

      // コントラストと明るさを調整（ヒストグラム均等化）
      const range = maxBrightness - minBrightness;
      const scale = range > 0 ? 255 / range : 1;
      const offset = -minBrightness * scale;

      for (let i = 0; i < data.length; i += 4) {
        data[i] = Math.max(0, Math.min(255, data[i] * scale + offset));
        data[i + 1] = Math.max(0, Math.min(255, data[i + 1] * scale + offset));
        data[i + 2] = Math.max(0, Math.min(255, data[i + 2] * scale + offset));
      }

      // シャープネス向上（Unsharp Masking風の処理）
      // 簡易的なシャープネスフィルタを適用（大きな画像の場合はスキップ）
      const width = imageData.width;
      const height = imageData.height;
      const pixelCount = width * height;
      
      // パフォーマンス考慮: 100万ピクセル以下の場合のみシャープネス処理を実行
      if (pixelCount <= 1000000) {
        const sharpenedData = new Uint8ClampedArray(data.length);
        
        // エッジ部分を先にコピー
        for (let i = 0; i < data.length; i += 4) {
          const y = Math.floor((i / 4) / width);
          const x = (i / 4) % width;
          if (y === 0 || y === height - 1 || x === 0 || x === width - 1) {
            sharpenedData[i] = data[i];
            sharpenedData[i + 1] = data[i + 1];
            sharpenedData[i + 2] = data[i + 2];
            sharpenedData[i + 3] = data[i + 3];
          }
        }
        
        // 内部ピクセルのシャープネス処理
        for (let y = 1; y < height - 1; y++) {
          for (let x = 1; x < width - 1; x++) {
            for (let c = 0; c < 3; c++) {
              const idx = (y * width + x) * 4 + c;
              const center = data[idx];
              const top = data[((y - 1) * width + x) * 4 + c];
              const bottom = data[((y + 1) * width + x) * 4 + c];
              const left = data[(y * width + (x - 1)) * 4 + c];
              const right = data[(y * width + (x + 1)) * 4 + c];
              
              // ラプラシアンフィルタ（エッジ強調）
              const laplacian = center * 5 - (top + bottom + left + right);
              const sharpened = center + laplacian * 0.2; // シャープネス強度を調整（控えめに）
              
              sharpenedData[idx] = Math.max(0, Math.min(255, sharpened));
            }
            sharpenedData[(y * width + x) * 4 + 3] = data[(y * width + x) * 4 + 3]; // Alphaチャンネル
          }
        }
        
        // シャープネス処理済みデータを使用
        for (let i = 0; i < data.length; i++) {
          data[i] = sharpenedData[i];
        }
      }

      ctx.putImageData(imageData, 0, 0);

      // CanvasをBlobに変換
      canvas.toBlob(
        (blob) => {
          if (blob) {
            const correctedFile = new File([blob], file.name, { type: file.type });
            resolve(correctedFile);
          } else {
            resolve(file);
          }
        },
        file.type || 'image/png',
        0.95
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };

    img.src = url;
  });
}


