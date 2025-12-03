import { AnswerTemplate, AnswerItem } from '@/app/store/answerTemplateStore';
import { parseQuestionsAndAnswers, extractAnswersOnly } from '@/app/lib/parsers/questionParser';

export interface ParsedContent {
  text: string;
  questions?: Array<{
    majorNumber?: number;
    minorNumber: number;
    questionText?: string;
    answer?: string;
  }>;
  answers?: Record<string, string>;
}

export function buildTemplateFromParsedContent(
  name: string,
  parsed: ParsedContent,
): Omit<AnswerTemplate, 'id' | 'createdAt' | 'updatedAt'> {
  let questions = parsed.questions;
  let answersMap: Map<string, string> | undefined;

  if (parsed.answers) {
    answersMap = new Map(Object.entries(parsed.answers));
  }

  if (!questions && !answersMap) {
    // テキストから問題と解答を抽出
    const fromText = parseQuestionsAndAnswers(parsed.text);
    questions = fromText.questions;

    if (!answersMap) {
      answersMap = extractAnswersOnly(parsed.text);
    }
  }

  // デバッグ用: 抽出されたテキストと検出結果をログに出力
  console.log('[Template Build] Questions found:', questions?.length || 0);
  console.log('[Template Build] Answers found:', answersMap?.size || 0);
  if (answersMap && answersMap.size > 0) {
    console.log('[Template Build] Sample answers:', Array.from(answersMap.entries()).slice(0, 5));
  } else {
    console.log('[Template Build] No answers found. Text sample (first 1000 chars):', parsed.text.substring(0, 1000));
  }

  const answerItems: AnswerItem[] = [];

  if (questions && questions.length > 0) {
    for (const q of questions) {
      if (q.answer) {
        answerItems.push({
          majorNumber: q.majorNumber,
          questionNumber: q.minorNumber,
          answer: q.answer,
          points: 1,
        });
      }
    }
  } else if (answersMap && answersMap.size > 0) {
    for (const [key, answer] of answersMap.entries()) {
      const parts = key.split('-');
      if (parts.length === 2) {
        answerItems.push({
          majorNumber: parseInt(parts[0], 10),
          questionNumber: parseInt(parts[1], 10),
          answer: answer,
          points: 1,
        });
      } else {
        answerItems.push({
          questionNumber: parseInt(key, 10),
          answer: answer,
          points: 1,
        });
      }
    }

    answerItems.sort((a, b) => {
      if (a.majorNumber !== undefined && b.majorNumber !== undefined) {
        if (a.majorNumber !== b.majorNumber) {
          return a.majorNumber - b.majorNumber;
        }
      }
      return a.questionNumber - b.questionNumber;
    });
  } else {
    // テキスト抽出が不十分な場合、画像として埋め込まれている可能性がある
    const textLength = parsed.text?.length || 0;
    if (textLength < 100) {
      throw new Error('PDFから解答を自動で読み取ることができませんでした。\n\nこのPDFは画像として作成されているため、自動で解答を検出できません。\n\n以下の方法で採点を進めることができます：\n・「見本画像の枠編集」ページで、手動で解答枠を作成してください\n・枠を作成した後、各枠に解答を入力して採点を進めることができます');
    }
    throw new Error('問題または解答が見つかりませんでした。ファイルの形式を確認してください。');
  }

  if (answerItems.length === 0) {
    const textLength = parsed.text?.length || 0;
    if (textLength < 100) {
      throw new Error('PDFから解答を自動で読み取ることができませんでした。\n\nこのPDFは画像として作成されているため、自動で解答を検出できません。\n\n以下の方法で採点を進めることができます：\n・「見本画像の枠編集」ページで、手動で解答枠を作成してください\n・枠を作成した後、各枠に解答を入力して採点を進めることができます');
    }
    throw new Error('解答が見つかりませんでした');
  }

  const totalPoints = answerItems.reduce((sum, item) => sum + (item.points || 1), 0);

  return {
    name,
    description: `自動生成: ${answerItems.length}問`,
    answers: answerItems,
    totalPoints,
  };
}






