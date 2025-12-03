/**
 * 開発用のダミー画像を生成するユーティリティ
 */

/**
 * キャンバスを使ってダミー画像を生成
 */
export function generateMockImage(width: number = 800, height: number = 1200): File {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  
  if (!ctx) {
    throw new Error('Canvas context not available');
  }

  // 背景を白に
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // グリッド線を描画（解答用紙風）
  ctx.strokeStyle = '#cccccc';
  ctx.lineWidth = 1;
  
  // 縦線
  for (let x = 50; x < width; x += 50) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  
  // 横線
  for (let y = 50; y < height; y += 50) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // タイトルエリア
  ctx.fillStyle = '#333333';
  ctx.font = 'bold 24px Arial';
  ctx.fillText('テスト用紙（開発用ダミー）', 50, 50);
  
  // 問題番号エリア（左上から）
  ctx.fillStyle = '#000000';
  ctx.font = '16px Arial';
  for (let i = 0; i < 10; i++) {
    const x = 100 + (i % 5) * 150;
    const y = 150 + Math.floor(i / 5) * 200;
    
    // 問題番号
    ctx.fillText(`問${i + 1}`, x, y);
    
    // 解答欄（四角）
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y + 20, 100, 30);
    
    // 解答例
    ctx.fillStyle = '#666666';
    ctx.font = '14px Arial';
    ctx.fillText('解答欄', x + 5, y + 40);
  }

  // クラス・番号エリア
  ctx.fillStyle = '#000000';
  ctx.font = '14px Arial';
  ctx.fillText('クラス: 1年A組', 50, height - 100);
  ctx.fillText('番号: 1', 50, height - 80);
  ctx.fillText('氏名: テスト太郎', 50, height - 60);

  // キャンバスをBlobに変換
  return new Promise<File>((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        throw new Error('Failed to create blob');
      }
      const file = new File([blob], 'mock-answer-sheet.png', { type: 'image/png' });
      resolve(file);
    }, 'image/png');
  });
}

/**
 * 複数のダミー画像を生成
 */
export async function generateMockImages(count: number = 3): Promise<File[]> {
  const images: File[] = [];
  for (let i = 0; i < count; i++) {
    const image = await generateMockImage(800, 1200);
    images.push(image);
  }
  return images;
}


