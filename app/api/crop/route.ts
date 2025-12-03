import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';

interface NormalizedBox {
  id: string;
  majorNumber?: number;
  questionNumber: number;
  xNorm: number;
  yNorm: number;
  widthNorm: number;
  heightNorm: number;
}

interface LayoutPayload {
  layoutType: 'question-layout';
  normalizedBoxes: NormalizedBox[];
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('image') as File | null;
    const layoutJson = formData.get('layout') as string | null;

    if (!file) {
      return NextResponse.json(
        { error: '画像ファイルが提供されていません' },
        { status: 400 },
      );
    }

    if (!layoutJson) {
      return NextResponse.json(
        { error: 'レイアウト情報が提供されていません' },
        { status: 400 },
      );
    }

    const layout = JSON.parse(layoutJson) as LayoutPayload;
    if (!layout.normalizedBoxes || layout.normalizedBoxes.length === 0) {
      return NextResponse.json(
        { error: '有効なレイアウト情報が見つかりません' },
        { status: 400 },
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const inputBuffer = Buffer.from(arrayBuffer);

    const image = sharp(inputBuffer);
    const metadata = await image.metadata();

    if (!metadata.width || !metadata.height) {
      return NextResponse.json(
        { error: '画像サイズの取得に失敗しました' },
        { status: 400 },
      );
    }

    const width = metadata.width;
    const height = metadata.height;

    const crops = await Promise.all(
      layout.normalizedBoxes.map(async (box) => {
        const left = Math.max(0, Math.round(box.xNorm * width));
        const top = Math.max(0, Math.round(box.yNorm * height));
        const cropWidth = Math.min(
          width - left,
          Math.round(box.widthNorm * width),
        );
        const cropHeight = Math.min(
          height - top,
          Math.round(box.heightNorm * height),
        );

        const buf = await image
          .clone()
          .extract({ left, top, width: cropWidth, height: cropHeight })
          .png()
          .toBuffer();

        return {
          id: box.id,
          majorNumber: box.majorNumber,
          questionNumber: box.questionNumber,
          left,
          top,
          width: cropWidth,
          height: cropHeight,
          imageBase64: `data:image/png;base64,${buf.toString('base64')}`,
        };
      }),
    );

    return NextResponse.json({ crops });
  } catch (error) {
    console.error('Crop API error:', error);
    return NextResponse.json(
      { error: '画像の切り出しに失敗しました', details: String(error) },
      { status: 500 },
    );
  }
}






