// Next.js との相性を考えて legacy ビルドを使用
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf';

type PDFDocumentProxy = any;

// ワーカーを使わずにメインスレッドでレンダリングする設定
if (typeof window !== 'undefined') {
  try {
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    if (!pdfjs.GlobalWorkerOptions) {
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      pdfjs.GlobalWorkerOptions = {} as any;
    }
    // workerSrc が空だと例外になるため、ダミーのパス文字列を入れておく
    // （disableWorker: true にしているので実際には使われない）
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.js';
  } catch {
    // 失敗しても致命的ではないので無視
  }
}

/**
 * PDF をページごとの画像 (File) に変換
 * - ブラウザ側で実行
 */
export async function splitPdfToImages(file: File): Promise<File[]> {
  const arrayBuffer = await file.arrayBuffer();

  const loadingTask = pdfjs.getDocument({
    data: arrayBuffer,
    // ワーカーを使わない（fake worker エラー回避）
    disableWorker: true,
  });
  const pdf: PDFDocumentProxy = await loadingTask.promise;

  const images: File[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 2.0 });

    // Canvas を作成してページを描画
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) continue;

    canvas.width = viewport.width;
    canvas.height = viewport.height;

    await page.render({
      canvasContext: context as any,
      viewport,
    }).promise;

    // Canvas を Blob → File に変換
    const blob: Blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => {
        if (!b) {
          reject(new Error('PDFページの画像変換に失敗しました'));
        } else {
          resolve(b);
        }
      }, 'image/png');
    });

    const imageFile = new File(
      [blob],
      `${file.name.replace(/\.[^/.]+$/, '')}_p${pageNum}.png`,
      { type: 'image/png' },
    );

    images.push(imageFile);
  }

  return images;
}


