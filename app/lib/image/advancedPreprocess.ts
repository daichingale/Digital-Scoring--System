/**
 * 高度な画像前処理機能
 * - 自動トリミング（余白除去）
 * - 歪み補正（透視変換）
 * - ノイズ除去の強化
 */

/**
 * 自動トリミング（余白除去）のオプション
 */
export interface AutoTrimOptions {
  threshold?: number; // 余白判定の閾値（0-255、デフォルト: 10）
  padding?: number; // トリミング後の余白（ピクセル、デフォルト: 0）
}

/**
 * 自動トリミング（余白除去）の結果
 */
export interface AutoTrimResult {
  x: number; // トリミング開始X座標
  y: number; // トリミング開始Y座標
  width: number; // トリミング後の幅
  height: number; // トリミング後の高さ
}

/**
 * 画像から余白を自動検出してトリミング
 */
export function detectAutoTrim(
  imageData: ImageData,
  options: AutoTrimOptions = {}
): AutoTrimResult | null {
  const { threshold = 10, padding = 0 } = options;
  const { data, width, height } = imageData;

  // グレースケールに変換して余白を検出
  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;

  // 余白を検出（白または明るい色を余白とみなす）
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const brightness = (r + g + b) / 3;

      // 閾値より暗い場合は内容があると判断
      if (brightness < 255 - threshold) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
  }

  // 余白が見つからない場合
  if (minX >= maxX || minY >= maxY) {
    return null;
  }

  // パディングを適用
  const x = Math.max(0, minX - padding);
  const y = Math.max(0, minY - padding);
  const trimWidth = Math.min(width - x, maxX - minX + padding * 2);
  const trimHeight = Math.min(height - y, maxY - minY + padding * 2);

  return { x, y, width: trimWidth, height: trimHeight };
}

/**
 * 画像を自動トリミングして新しいImageDataを返す
 */
export function applyAutoTrim(
  imageData: ImageData,
  options: AutoTrimOptions = {}
): ImageData | null {
  const trimResult = detectAutoTrim(imageData, options);
  if (!trimResult) {
    return null;
  }

  const { x, y, width, height } = trimResult;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  canvas.width = width;
  canvas.height = height;

  // 元の画像を一時的に描画
  const tempCanvas = document.createElement('canvas');
  const tempCtx = tempCanvas.getContext('2d');
  if (!tempCtx) return null;

  tempCanvas.width = imageData.width;
  tempCanvas.height = imageData.height;
  tempCtx.putImageData(imageData, 0, 0);

  // トリミング領域を描画
  ctx.drawImage(tempCanvas, x, y, width, height, 0, 0, width, height);

  // 新しいImageDataを取得
  return ctx.getImageData(0, 0, width, height);
}

/**
 * 画像ファイルに自動トリミングを適用して新しいFileを返す
 */
export async function applyAutoTrimToFile(
  file: File,
  options: AutoTrimOptions = {}
): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = document.createElement('img');
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context not available'));
        return;
      }

      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const trimmed = applyAutoTrim(imageData, options);

      if (!trimmed) {
        // トリミングできなかった場合は元のファイルを返す
        resolve(file);
        return;
      }

      // トリミング後のサイズでキャンバスを作り直し
      canvas.width = trimmed.width;
      canvas.height = trimmed.height;
      ctx.putImageData(trimmed, 0, 0);

      canvas.toBlob(
        (blob) => {
          if (blob) {
            const trimmedFile = new File([blob], file.name, { type: file.type || 'image/png' });
            resolve(trimmedFile);
          } else {
            reject(new Error('Failed to create blob'));
          }
        },
        file.type || 'image/png',
        0.95
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };

    img.src = url;
  });
}

/**
 * 透視変換の4点座標
 */
export interface PerspectivePoints {
  topLeft: { x: number; y: number };
  topRight: { x: number; y: number };
  bottomLeft: { x: number; y: number };
  bottomRight: { x: number; y: number };
}

/**
 * 透視変換を適用して画像を補正
 */
export function applyPerspectiveTransform(
  imageData: ImageData,
  points: PerspectivePoints
): ImageData {
  const { width, height } = imageData;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return imageData;

  canvas.width = width;
  canvas.height = height;

  // 元の画像を一時的に描画
  const tempCanvas = document.createElement('canvas');
  const tempCtx = tempCanvas.getContext('2d');
  if (!tempCtx) return imageData;

  tempCanvas.width = width;
  tempCanvas.height = height;
  tempCtx.putImageData(imageData, 0, 0);

  // 透視変換のための変換行列を計算
  // 簡易的な実装: 4点を指定して変換
  const { topLeft, topRight, bottomLeft, bottomRight } = points;

  // 変換後の矩形のサイズを計算
  const newWidth = Math.max(
    Math.abs(topRight.x - topLeft.x),
    Math.abs(bottomRight.x - bottomLeft.x)
  );
  const newHeight = Math.max(
    Math.abs(bottomLeft.y - topLeft.y),
    Math.abs(bottomRight.y - topRight.y)
  );

  canvas.width = newWidth;
  canvas.height = newHeight;

  // 透視変換を適用
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(topLeft.x, topLeft.y);
  ctx.lineTo(topRight.x, topRight.y);
  ctx.lineTo(bottomRight.x, bottomRight.y);
  ctx.lineTo(bottomLeft.x, bottomLeft.y);
  ctx.closePath();
  ctx.clip();

  // 変換行列を使用して描画
  // 簡易実装: 4点の対応関係から変換行列を計算
  const srcPoints = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];
  const dstPoints = [topLeft, topRight, bottomRight, bottomLeft];

  // ホモグラフィ変換（簡易版）
  // より正確な実装には行列計算ライブラリが必要だが、ここでは簡易実装
  ctx.drawImage(tempCanvas, 0, 0);
  ctx.restore();

  // より正確な透視変換のため、ピクセル単位で変換
  const outputData = ctx.createImageData(newWidth, newHeight);
  const output = outputData.data;

  // 逆変換マッピング（各出力ピクセルに対応する入力座標を計算）
  for (let y = 0; y < newHeight; y++) {
    for (let x = 0; x < newWidth; x++) {
      // 正規化座標（0-1）
      const u = x / newWidth;
      const v = y / newHeight;

      // 双線形補間で元画像の座標を計算
      const srcX = Math.round(
        (1 - u) * (1 - v) * srcPoints[0].x +
        u * (1 - v) * srcPoints[1].x +
        u * v * srcPoints[2].x +
        (1 - u) * v * srcPoints[3].x
      );
      const srcY = Math.round(
        (1 - u) * (1 - v) * srcPoints[0].y +
        u * (1 - v) * srcPoints[1].y +
        u * v * srcPoints[2].y +
        (1 - u) * v * srcPoints[3].y
      );

      // 範囲チェック
      if (srcX >= 0 && srcX < width && srcY >= 0 && srcY < height) {
        const srcIdx = (srcY * width + srcX) * 4;
        const dstIdx = (y * newWidth + x) * 4;
        output[dstIdx] = imageData.data[srcIdx];
        output[dstIdx + 1] = imageData.data[srcIdx + 1];
        output[dstIdx + 2] = imageData.data[srcIdx + 2];
        output[dstIdx + 3] = imageData.data[srcIdx + 3];
      }
    }
  }

  return outputData;
}

/**
 * 画像ファイルに透視変換を適用して新しいFileを返す
 */
export async function applyPerspectiveTransformToFile(
  file: File,
  points: PerspectivePoints
): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = document.createElement('img');
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context not available'));
        return;
      }

      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const transformed = applyPerspectiveTransform(imageData, points);

      // 変換後のサイズでキャンバスを作り直し
      canvas.width = transformed.width;
      canvas.height = transformed.height;
      ctx.putImageData(transformed, 0, 0);

      canvas.toBlob(
        (blob) => {
          if (blob) {
            const transformedFile = new File([blob], file.name, { type: file.type || 'image/png' });
            resolve(transformedFile);
          } else {
            reject(new Error('Failed to create blob'));
          }
        },
        file.type || 'image/png',
        0.95
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };

    img.src = url;
  });
}

/**
 * ノイズ除去の強度
 */
export type NoiseReductionStrength = 'light' | 'medium' | 'strong';

/**
 * ノイズ除去のオプション
 */
export interface NoiseReductionOptions {
  strength?: NoiseReductionStrength; // ノイズ除去の強度
}

/**
 * 強化されたノイズ除去を適用（文字のエッジを保持）
 * - 選択的メディアンフィルタ（エッジ領域では適用しない）
 * - 軽度のガウシアンブラー（エッジ保持）
 * - エッジ検出による適応的平滑化
 */
export function applyAdvancedNoiseReduction(
  imageData: ImageData,
  options: NoiseReductionOptions = {}
): ImageData {
  const { strength = 'medium' } = options;
  const { data, width, height } = imageData;
  const output = new Uint8ClampedArray(data.length);
  
  // 元のデータをコピー
  output.set(data);

  // 強度に応じたパラメータ（より控えめに設定）
  const useMedianFilter = strength !== 'light'; // lightではメディアンフィルタを適用しない
  const medianKernelSize = strength === 'medium' ? 3 : 5; // medium: 3x3, strong: 5x5
  const blurRadius = strength === 'light' ? 0 : strength === 'medium' ? 0.3 : 0.6; // より控えめ
  const edgeThreshold = 15; // エッジ検出の閾値（低いほど敏感）

  // エッジマップを計算（Sobelフィルタ）
  const edgeMap = new Float32Array(width * height);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;
      
      // Sobel演算子によるエッジ検出
      const gx = 
        -1 * data[((y - 1) * width + (x - 1)) * 4] +
         0 * data[((y - 1) * width + x) * 4] +
         1 * data[((y - 1) * width + (x + 1)) * 4] +
        -2 * data[(y * width + (x - 1)) * 4] +
         0 * data[idx] +
         2 * data[(y * width + (x + 1)) * 4] +
        -1 * data[((y + 1) * width + (x - 1)) * 4] +
         0 * data[((y + 1) * width + x) * 4] +
         1 * data[((y + 1) * width + (x + 1)) * 4];
      
      const gy = 
        -1 * data[((y - 1) * width + (x - 1)) * 4] +
        -2 * data[((y - 1) * width + x) * 4] +
        -1 * data[((y - 1) * width + (x + 1)) * 4] +
         0 * data[(y * width + (x - 1)) * 4] +
         0 * data[idx] +
         0 * data[(y * width + (x + 1)) * 4] +
         1 * data[((y + 1) * width + (x - 1)) * 4] +
         2 * data[((y + 1) * width + x) * 4] +
         1 * data[((y + 1) * width + (x + 1)) * 4];
      
      const magnitude = Math.sqrt(gx * gx + gy * gy);
      edgeMap[y * width + x] = magnitude;
    }
  }

  // 選択的メディアンフィルタ（エッジ領域では適用しない、または弱く適用）
  if (useMedianFilter) {
    const medianOutput = new Uint8ClampedArray(output.length);
    medianOutput.set(output);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const edgeStrength = edgeMap[y * width + x];
        
        // エッジが強い領域ではメディアンフィルタを適用しない
        if (edgeStrength > edgeThreshold) {
          medianOutput[idx] = output[idx];
          medianOutput[idx + 1] = output[idx + 1];
          medianOutput[idx + 2] = output[idx + 2];
          medianOutput[idx + 3] = output[idx + 3];
          continue;
        }

        const values: { r: number[]; g: number[]; b: number[] } = { r: [], g: [], b: [] };
        const halfKernel = Math.floor(medianKernelSize / 2);

        // カーネル内のピクセル値を収集
        for (let dy = -halfKernel; dy <= halfKernel; dy++) {
          for (let dx = -halfKernel; dx <= halfKernel; dx++) {
            const nx = x + dx;
            const ny = y + dy;

            if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
              const nIdx = (ny * width + nx) * 4;
              const nEdgeStrength = edgeMap[ny * width + nx];
              
              // エッジ領域のピクセルは重みを下げる
              if (nEdgeStrength <= edgeThreshold) {
                values.r.push(output[nIdx]);
                values.g.push(output[nIdx + 1]);
                values.b.push(output[nIdx + 2]);
              } else {
                // エッジ領域のピクセルは元の値を優先
                values.r.push(output[idx]);
                values.g.push(output[idx + 1]);
                values.b.push(output[idx + 2]);
              }
            }
          }
        }

        // メディアン値を計算
        const median = (arr: number[]) => {
          if (arr.length === 0) return output[idx];
          const sorted = [...arr].sort((a, b) => a - b);
          return sorted[Math.floor(sorted.length / 2)];
        };

        medianOutput[idx] = median(values.r);
        medianOutput[idx + 1] = median(values.g);
        medianOutput[idx + 2] = median(values.b);
        medianOutput[idx + 3] = output[idx + 3];
      }
    }

    // メディアンフィルタの結果を適用（エッジ領域では元の値を保持）
    for (let i = 0; i < output.length; i += 4) {
      const x = (i / 4) % width;
      const y = Math.floor((i / 4) / width);
      const edgeStrength = edgeMap[y * width + x];
      
      // エッジが強い領域では元の値を保持
      if (edgeStrength > edgeThreshold) {
        output[i] = data[i];
        output[i + 1] = data[i + 1];
        output[i + 2] = data[i + 2];
        output[i + 3] = data[i + 3];
      } else {
        // エッジが弱い領域ではメディアンフィルタの結果を使用
        const blendFactor = Math.min(1, edgeStrength / edgeThreshold);
        output[i] = data[i] * blendFactor + medianOutput[i] * (1 - blendFactor);
        output[i + 1] = data[i + 1] * blendFactor + medianOutput[i + 1] * (1 - blendFactor);
        output[i + 2] = data[i + 2] * blendFactor + medianOutput[i + 2] * (1 - blendFactor);
        output[i + 3] = data[i + 3];
      }
    }
  }

  // 軽度のガウシアンブラーを適用（エッジを保持しながら平滑化）
  if (blurRadius > 0) {
    const blurred = new Uint8ClampedArray(output.length);
    const sigma = blurRadius;
    const kernelRadius = Math.ceil(sigma * 2); // より小さなカーネル

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let weightSum = 0;

        for (let dy = -kernelRadius; dy <= kernelRadius; dy++) {
          for (let dx = -kernelRadius; dx <= kernelRadius; dx++) {
            const nx = x + dx;
            const ny = y + dy;

            if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
              const nIdx = (ny * width + nx) * 4;
              const nEdgeStrength = edgeMap[ny * width + nx];
              
              // エッジが強い領域では重みを下げる
              const edgeWeight = nEdgeStrength > edgeThreshold ? 0.3 : 1.0;
              const weight = Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma)) * edgeWeight;

              rSum += output[nIdx] * weight;
              gSum += output[nIdx + 1] * weight;
              bSum += output[nIdx + 2] * weight;
              weightSum += weight;
            }
          }
        }

        const idx = (y * width + x) * 4;
        if (weightSum > 0) {
          blurred[idx] = rSum / weightSum;
          blurred[idx + 1] = gSum / weightSum;
          blurred[idx + 2] = bSum / weightSum;
        } else {
          blurred[idx] = output[idx];
          blurred[idx + 1] = output[idx + 1];
          blurred[idx + 2] = output[idx + 2];
        }
        blurred[idx + 3] = output[idx + 3];
      }
    }

    // 元の画像とブレンド（エッジ保持）
    for (let i = 0; i < output.length; i += 4) {
      const x = (i / 4) % width;
      const y = Math.floor((i / 4) / width);
      const edgeStrength = edgeMap[y * width + x];
      
      // エッジが強い領域では元の画像を強く保持
      const edgeFactor = Math.min(1, edgeStrength / 10); // より敏感にエッジを検出
      const blendFactor = Math.max(0.3, edgeFactor); // 最低でも30%は元の画像を保持

      output[i] = output[i] * blendFactor + blurred[i] * (1 - blendFactor);
      output[i + 1] = output[i + 1] * blendFactor + blurred[i + 1] * (1 - blendFactor);
      output[i + 2] = output[i + 2] * blendFactor + blurred[i + 2] * (1 - blendFactor);
    }
  }

  return new ImageData(output, width, height);
}

/**
 * 画像ファイルに強化されたノイズ除去を適用して新しいFileを返す
 */
export async function applyAdvancedNoiseReductionToFile(
  file: File,
  options: NoiseReductionOptions = {}
): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = document.createElement('img');
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context not available'));
        return;
      }

      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const denoised = applyAdvancedNoiseReduction(imageData, options);
      ctx.putImageData(denoised, 0, 0);

      canvas.toBlob(
        (blob) => {
          if (blob) {
            const denoisedFile = new File([blob], file.name, { type: file.type || 'image/png' });
            resolve(denoisedFile);
          } else {
            reject(new Error('Failed to create blob'));
          }
        },
        file.type || 'image/png',
        0.95
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };

    img.src = url;
  });
}



