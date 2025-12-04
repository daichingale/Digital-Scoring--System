import { NextRequest, NextResponse } from 'next/server';

interface TemplateBox {
  xNorm: number;
  yNorm: number;
  widthNorm: number;
  heightNorm: number;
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
    const file = formData.get('image') as File | null;
    const templateBoxesJson = formData.get('templateBoxes') as string | null;
    const existingBoxesJson = formData.get('existingBoxes') as string | null;
    const similarityThreshold = parseFloat(formData.get('similarityThreshold') as string || '0.7');
    const minScale = formData.get('minScale') as string | null;
    const maxScale = formData.get('maxScale') as string | null;
    const duplicateMode = (formData.get('duplicateMode') as string | null) || 'normal';

    if (!file) {
      return NextResponse.json(
        { error: '画像ファイルが提供されていません' },
        { status: 400 },
      );
    }

    if (!templateBoxesJson) {
      return NextResponse.json(
        { error: 'テンプレート枠が提供されていません' },
        { status: 400 },
      );
    }

    let templateBoxes: TemplateBox[] = [];
    try {
      templateBoxes = JSON.parse(templateBoxesJson) as TemplateBox[];
      if (!Array.isArray(templateBoxes) || templateBoxes.length === 0) {
        return NextResponse.json(
          { error: 'テンプレート枠が空です' },
          { status: 400 },
        );
      }
    } catch {
      return NextResponse.json(
        { error: 'テンプレート枠のパースに失敗しました' },
        { status: 400 },
      );
    }

    // Pythonバックエンドに委譲
    const backendUrl =
      process.env.PY_BACKEND_URL || 'http://localhost:8000';

    try {
      const backendForm = new FormData();
      backendForm.append('image', file);
      backendForm.append('templateBoxes', templateBoxesJson);
      if (existingBoxesJson) {
        backendForm.append('existingBoxes', existingBoxesJson);
      }
      backendForm.append('similarityThreshold', similarityThreshold.toString());
      if (minScale) {
        backendForm.append('minScale', minScale);
      }
      if (maxScale) {
        backendForm.append('maxScale', maxScale);
      }
      if (duplicateMode) {
        backendForm.append('duplicateMode', duplicateMode);
      }

      const backendRes = await fetch(`${backendUrl}/layout/similar-detect`, {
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
          'Python backend similar-detect failed:',
          backendRes.status,
          await backendRes.text().catch(() => ''),
        );
      }
    } catch (err) {
      console.warn('Python backend similar-detect error:', err);
    }

    // フォールバック: エラーを返す
    return NextResponse.json(
      {
        error: '類似形状検出に失敗しました',
      },
      { status: 500 },
    );
  } catch (error) {
    console.error('Similar detect API error:', error);
    return NextResponse.json(
      {
        error: '類似形状検出中にエラーが発生しました',
        details: String(error),
      },
      { status: 500 },
    );
  }
}

