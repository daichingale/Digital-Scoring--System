/**
 * 問題と解答の自動抽出機能
 * 大問・小問の認識と、様々な形式からの問題・解答抽出
 */

export interface QuestionInfo {
  majorNumber?: number; // 大問番号
  minorNumber: number; // 小問番号
  questionText?: string; // 問題文
  answer?: string; // 解答
  points?: number; // 配点
}

export interface ParsedTest {
  questions: QuestionInfo[];
  metadata?: {
    testName?: string;
    totalQuestions?: number;
  };
}

/**
 * 大問・小問番号を抽出
 * 例: "大問1 (1)" → { majorNumber: 1, minorNumber: 1 }
 *     "問2" → { minorNumber: 2 }
 *     "1-1" → { majorNumber: 1, minorNumber: 1 }
 */
export function extractQuestionNumber(text: string): { majorNumber?: number; minorNumber: number } | null {
  // パターン1: "大問1 (1)" または "大問1-1"
  const pattern1 = /大問\s*(\d+)[\s\-\(（](\d+)[\)）]?/;
  let match = text.match(pattern1);
  if (match) {
    return {
      majorNumber: parseInt(match[1], 10),
      minorNumber: parseInt(match[2], 10),
    };
  }

  // パターン2: "1-1" または "1.1"
  const pattern2 = /(\d+)[\-\.](\d+)/;
  match = text.match(pattern2);
  if (match) {
    return {
      majorNumber: parseInt(match[1], 10),
      minorNumber: parseInt(match[2], 10),
    };
  }

  // パターン3: "問1" または "問題1" または "1."
  const pattern3 = /(?:問|問題|Q)?\s*(\d+)[\.\)）]/;
  match = text.match(pattern3);
  if (match) {
    return {
      minorNumber: parseInt(match[1], 10),
    };
  }

  // パターン4: 単純な数字
  const pattern4 = /^(\d+)$/;
  match = text.match(pattern4);
  if (match) {
    return {
      minorNumber: parseInt(match[1], 10),
    };
  }

  return null;
}

/**
 * テキストから問題と解答を抽出
 */
export function parseQuestionsAndAnswers(text: string): ParsedTest {
  const questions: QuestionInfo[] = [];
  const lines = text.split('\n').map((line) => line.trim()).filter((line) => line.length > 0);

  let currentMajorNumber: number | undefined;
  let questionCounter = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // 大問の検出
    const majorMatch = line.match(/大問\s*(\d+)/);
    if (majorMatch) {
      currentMajorNumber = parseInt(majorMatch[1], 10);
      continue;
    }

    // 問題番号の検出
    const questionNum = extractQuestionNumber(line);
    if (questionNum) {
      questionCounter++;
      const question: QuestionInfo = {
        majorNumber: questionNum.majorNumber || currentMajorNumber,
        minorNumber: questionNum.minorNumber,
        questionText: line,
      };

      // 次の行が解答の可能性をチェック
      if (i + 1 < lines.length) {
        const nextLine = lines[i + 1];
        // 解答のパターン: "解答: A" または "答え: 42" など
        const answerMatch = nextLine.match(/(?:解答|答え|答|Answer)[:：]\s*(.+)/i);
        if (answerMatch) {
          question.answer = answerMatch[1].trim();
          i++; // 次の行をスキップ
        }
      }

      questions.push(question);
    }
  }

  return {
    questions,
    metadata: {
      totalQuestions: questions.length,
    },
  };
}

/**
 * 解答のみを抽出（解答用紙から）
 */
export function extractAnswersOnly(text: string): Map<string, string> {
  const answers = new Map<string, string>();
  const lines = text.split('\n');

  for (const line of lines) {
    // パターン1: "1. A" または "1: A"
    const pattern1 = /(\d+)[\.:：]\s*([A-Za-z0-9あ-んア-ン一-龯]+)/;
    let match = line.match(pattern1);
    if (match) {
      answers.set(match[1], match[2].trim());
      continue;
    }

    // パターン2: "大問1 (1) A"
    const pattern2 = /大問\s*(\d+)[\s\-\(（](\d+)[\)）]\s*([A-Za-z0-9あ-んア-ン一-龯]+)/;
    match = line.match(pattern2);
    if (match) {
      const key = `${match[1]}-${match[2]}`;
      answers.set(key, match[3].trim());
      continue;
    }

    // パターン3: "1-1: A"
    const pattern3 = /(\d+)[\-\.](\d+)[:：]\s*([A-Za-z0-9あ-んア-ン一-龯]+)/;
    match = line.match(pattern3);
    if (match) {
      const key = `${match[1]}-${match[2]}`;
      answers.set(key, match[3].trim());
    }
  }

  return answers;
}

/**
 * 大問・小問のキーを生成
 */
export function createQuestionKey(majorNumber: number | undefined, minorNumber: number): string {
  if (majorNumber !== undefined) {
    return `${majorNumber}-${minorNumber}`;
  }
  return minorNumber.toString();
}

/**
 * キーから大問・小問番号を取得
 */
export function parseQuestionKey(key: string): { majorNumber?: number; minorNumber: number } {
  const parts = key.split('-');
  if (parts.length === 2) {
    return {
      majorNumber: parseInt(parts[0], 10),
      minorNumber: parseInt(parts[1], 10),
    };
  }
  return {
    minorNumber: parseInt(key, 10),
  };
}


