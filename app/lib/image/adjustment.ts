/**
 * 画像の明るさ・コントラストを調整
 */
export function adjustImageBrightnessContrast(
  imageData: ImageData,
  brightness: number, // -100 ～ 100
  contrast: number // -100 ～ 100
): ImageData {
  const data = new Uint8ClampedArray(imageData.data);
  const brightnessFactor = brightness / 100;
  const contrastFactor = (contrast + 100) / 100;

  for (let i = 0; i < data.length; i += 4) {
    // 明るさ調整
    let r = data[i] + brightnessFactor * 255;
    let g = data[i + 1] + brightnessFactor * 255;
    let b = data[i + 2] + brightnessFactor * 255;

    // コントラスト調整（中間値128を基準に）
    r = (r - 128) * contrastFactor + 128;
    g = (g - 128) * contrastFactor + 128;
    b = (b - 128) * contrastFactor + 128;

    // 0-255の範囲にクランプ
    data[i] = Math.max(0, Math.min(255, r));
    data[i + 1] = Math.max(0, Math.min(255, g));
    data[i + 2] = Math.max(0, Math.min(255, b));
    // Alphaチャンネルはそのまま
  }

  return new ImageData(data, imageData.width, imageData.height);
}

/**
 * 画像ファイルに明るさ・コントラスト調整を適用して新しいFileを返す
 */
export async function applyImageAdjustment(
  file: File,
  brightness: number,
  contrast: number
): Promise<File> {
  return new Promise((resolve, reject) => {
    // Next.js/ブラウザ環境で安全に動作するよう、コンストラクタではなく createElement を使用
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
      const adjusted = adjustImageBrightnessContrast(imageData, brightness, contrast);
      ctx.putImageData(adjusted, 0, 0);

      canvas.toBlob(
        (blob) => {
          if (blob) {
            const adjustedFile = new File([blob], file.name, { type: file.type || 'image/png' });
            resolve(adjustedFile);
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

