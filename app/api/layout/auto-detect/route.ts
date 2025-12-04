import { NextRequest, NextResponse } from 'next/server';

interface TemplateMeta {
  answers?: Array<{
    majorNumber?: number;
    questionNumber: number;
  }>;
}

interface NormalizedBox {
  id: string;
  majorNumber?: number;
  questionNumber: number;
  xNorm: number;
  yNorm: number;
  widthNorm: number;
  heightNorm: number;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    // 画像は将来のOpenCV連携用に受け取っておく（現時点では内容は使わない）
    const file = formData.get('image') as File | null;
    const templateMetaJson = formData.get('templateMeta') as string | null;
    const paramsJson = formData.get('params') as string | null;

    if (!file) {
      return NextResponse.json(
        { error: '画像ファイルが提供されていません' },
        { status: 400 },
      );
    }

    let templateMeta: TemplateMeta | null = null;
    if (templateMetaJson) {
      try {
        templateMeta = JSON.parse(templateMetaJson) as TemplateMeta;
      } catch {
        // パースに失敗しても致命的ではないので無視
      }
    }

    const answers = templateMeta?.answers || [];

    // まずはPythonバックエンド（FastAPI + OpenCV）に委譲してみる
    // 環境変数 PY_BACKEND_URL があればそれを使い、なければ http://localhost:8000 を想定
    const backendUrl =
      process.env.PY_BACKEND_URL || 'http://localhost:8000';

    try {
      const backendForm = new FormData();
      backendForm.append('image', file);
      if (templateMetaJson) {
        backendForm.append('templateMeta', templateMetaJson);
      }
      if (paramsJson) {
        backendForm.append('params', paramsJson);
      }

      const backendRes = await fetch(`${backendUrl}/layout/auto-detect`, {
        method: 'POST',
        body: backendForm,
      });

      if (backendRes.ok) {
        const data = await backendRes.json();
        if (Array.isArray(data.normalizedBoxes)) {
          return NextResponse.json(data);
        }
      } else {
        console.warn(
          'Python backend auto-detect failed:',
          backendRes.status,
          await backendRes.text().catch(() => ''),
        );
      }
    } catch (err) {
      console.warn('Python backend auto-detect error:', err);
    }

    // ==== フロント側フォールバック：簡易レイアウト生成アルゴリズム（ベータ版）====
    // 目的: Pythonバックエンドが使えない環境でも、
    // 「とりあえず意味のありそうなグリッド」を自動で配置する

    const total = Math.max(answers.length, 1);

    // 問題数に応じて列数を調整（多いほど列を増やす）
    let cols = 3;
    if (total >= 40) cols = 5;
    else if (total >= 25) cols = 4;
    else if (total <= 10) cols = 2;

    const rows = Math.ceil(total / cols);

    // 余白を少し確保しつつ、ページ全体を均等に分割
    const paddingX = 0.05;
    const paddingY = 0.05;
    const usableWidth = 1 - paddingX * 2;
    const usableHeight = 1 - paddingY * 2;

    const cellWidth = usableWidth / cols;
    const cellHeight = usableHeight / rows;

    const normalizedBoxes: NormalizedBox[] = Array.from({ length: total }).map(
      (_, index) => {
        const row = Math.floor(index / cols);
        const col = index % cols;

        const answerMeta = answers[index];

        const xNorm = paddingX + col * cellWidth + cellWidth * 0.05;
        const yNorm = paddingY + row * cellHeight + cellHeight * 0.05;
        const widthNorm = cellWidth * 0.9;
        const heightNorm = cellHeight * 0.9;

        return {
          id: `auto-${index}`,
          majorNumber: answerMeta?.majorNumber,
          questionNumber:
            answerMeta?.questionNumber !== undefined
              ? answerMeta.questionNumber
              : index + 1,
          xNorm,
          yNorm,
          widthNorm,
          heightNorm,
        };
      },
    );

    return NextResponse.json({
      layoutType: 'question-layout' as const,
      normalizedBoxes,
    });
  } catch (error) {
    console.error('Auto layout detect API error:', error);
    return NextResponse.json(
      {
        error: '自動レイアウト検出に失敗しました',
        details: String(error),
      },
      { status: 500 },
    );
  }
}


