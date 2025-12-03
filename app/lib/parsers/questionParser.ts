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
        const nextLine = lines[i + 1].trim();
        
        // パターン1: "解答: A" または "答え: 42" など
        const answerMatch = nextLine.match(/(?:解答|答え|答|Answer)[:：]\s*(.+)/i);
        if (answerMatch) {
          question.answer = answerMatch[1].trim();
          i++; // 次の行をスキップ
        }
        // パターン2: 次の行が解答のみ（全角スペースや空白で始まる短い文字列）
        // 例: "　　ア" や "ア" など
        else if (nextLine.length <= 10 && /^[\s　]*([A-Za-z0-9あ-んア-ン一-龯\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF〇×①②③④⑤⑥⑦⑧⑨⑩]+)[\s　]*$/.test(nextLine)) {
          const answerMatch2 = nextLine.match(/([A-Za-z0-9あ-んア-ン一-龯\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF〇×①②③④⑤⑥⑦⑧⑨⑩]+)/);
          if (answerMatch2) {
            question.answer = answerMatch2[1].trim();
            i++; // 次の行をスキップ
          }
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
 * より柔軟なパターンマッチングで様々な形式の解答を検出
 */
export function extractAnswersOnly(text: string): Map<string, string> {
  const answers = new Map<string, string>();
  const lines = text.split('\n');

  // 「解答」「答え」「答」などのセクションを検出
  let inAnswerSection = false;
  let answerSectionStart = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // 解答セクションの開始を検出
    if (/^(解答|答え|答|Answer|ANSWERS?)[:：]?/i.test(line)) {
      inAnswerSection = true;
      answerSectionStart = i;
      continue;
    }

    // 解答セクション内で、より柔軟に解答を検出
    if (inAnswerSection) {
      // パターン1: "1. A" または "1: A" または "1 A" または "(1) A"
      const pattern1 = /(?:^|\s)(?:\(?(\d+)\)?|問\s*(\d+))[\.:：\s]+\s*([A-Za-z0-9あ-んア-ン一-龯\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]+)/;
      let match = line.match(pattern1);
      if (match) {
        const qNum = match[1] || match[2];
        const answer = match[3].trim();
        if (qNum && answer && answer.length <= 50) { // 解答が長すぎる場合は除外
          answers.set(qNum, answer);
          continue;
        }
      }

      // パターン2: "大問1 (1) A" または "大問1-1 A"
      const pattern2 = /大問\s*(\d+)[\s\-\(（](\d+)[\)）]?\s*([A-Za-z0-9あ-んア-ン一-龯\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]+)/;
      match = line.match(pattern2);
      if (match) {
        const key = `${match[1]}-${match[2]}`;
        const answer = match[3].trim();
        if (answer && answer.length <= 50) {
          answers.set(key, answer);
          continue;
        }
      }

      // パターン3: "1-1: A" または "1.1: A"
      const pattern3 = /(\d+)[\-\.](\d+)[:：\s]+\s*([A-Za-z0-9あ-んア-ン一-龯\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]+)/;
      match = line.match(pattern3);
      if (match) {
        const key = `${match[1]}-${match[2]}`;
        const answer = match[3].trim();
        if (answer && answer.length <= 50) {
          answers.set(key, answer);
          continue;
        }
      }

      // パターン4: 表形式 "1\tA" または "1,A" (タブやカンマ区切り)
      const pattern4 = /^(\d+)[\t,]\s*([A-Za-z0-9あ-んア-ン一-龯\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]+)$/;
      match = line.match(pattern4);
      if (match) {
        const answer = match[2].trim();
        if (answer && answer.length <= 50) {
          answers.set(match[1], answer);
          continue;
        }
      }
    }

    // 解答セクション外でも、明らかな解答パターンを検出
    // パターン1: "1. A" または "1: A"
    const pattern1 = /^(\d+)[\.:：]\s*([A-Za-z0-9あ-んア-ン一-龯\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]+)$/;
    let match = line.match(pattern1);
    if (match) {
      const answer = match[2].trim();
      if (answer && answer.length <= 50) {
        answers.set(match[1], answer);
        continue;
      }
    }

    // パターン2: "大問1 (1) A"
    const pattern2 = /^大問\s*(\d+)[\s\-\(（](\d+)[\)）]\s*([A-Za-z0-9あ-んア-ン一-龯\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]+)$/;
    match = line.match(pattern2);
    if (match) {
      const key = `${match[1]}-${match[2]}`;
      const answer = match[3].trim();
      if (answer && answer.length <= 50) {
        answers.set(key, answer);
        continue;
      }
    }

    // パターン3: "1-1: A"
    const pattern3 = /^(\d+)[\-\.](\d+)[:：]\s*([A-Za-z0-9あ-んア-ン一-龯\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]+)$/;
    match = line.match(pattern3);
    if (match) {
      const key = `${match[1]}-${match[2]}`;
      const answer = match[3].trim();
      if (answer && answer.length <= 50) {
        answers.set(key, answer);
      }
    }
  }

  // 「問X(Y)」の次の行に解答がある形式を検出
  // 例: "問１(1)\n　　ア"
  if (answers.size === 0) {
    for (let i = 0; i < lines.length - 1; i++) {
      const line = lines[i].trim();
      const nextLine = lines[i + 1].trim();
      
      // パターン: "問１(1)" または "問1(1)" など
      const questionMatch = line.match(/問\s*(\d+)\s*[\(（](\d+)[\)）]/);
      if (questionMatch) {
        const majorNum = parseInt(questionMatch[1], 10);
        const minorNum = parseInt(questionMatch[2], 10);
        
        // 次の行が解答の可能性をチェック（短い文字列で、全角スペースや空白で始まる）
        if (nextLine.length <= 10 && /^[\s　]*([A-Za-z0-9あ-んア-ン一-龯\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF〇×①②③④⑤⑥⑦⑧⑨⑩]+)[\s　]*$/.test(nextLine)) {
          const answerMatch = nextLine.match(/([A-Za-z0-9あ-んア-ン一-龯\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF〇×①②③④⑤⑥⑦⑧⑨⑩]+)/);
          if (answerMatch) {
            const key = `${majorNum}-${minorNum}`;
            answers.set(key, answerMatch[1].trim());
            i++; // 次の行をスキップ
            continue;
          }
        }
      }
      
      // パターン: "問X" の次の行に解答
      const questionMatch2 = line.match(/問\s*(\d+)(?:\s|$)/);
      if (questionMatch2 && nextLine.length <= 10) {
        const answerMatch = nextLine.match(/^[\s　]*([A-Za-z0-9あ-んア-ン一-龯\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF〇×①②③④⑤⑥⑦⑧⑨⑩]+)[\s　]*$/);
        if (answerMatch) {
          answers.set(questionMatch2[1], answerMatch[1].trim());
          i++; // 次の行をスキップ
          continue;
        }
      }
    }
  }

  // 解答が見つからない場合、より寛容な検出を試行
  if (answers.size === 0) {
    // 数字と文字の組み合わせを探す（より寛容）
    for (const line of lines) {
      // "数字 文字" のパターン
      const loosePattern = /(\d+)\s+([A-Za-zあ-んア-ン一-龯]+)/;
      const match = line.match(loosePattern);
      if (match) {
        const answer = match[2].trim();
        if (answer && answer.length <= 20) { // 短い解答のみ
          answers.set(match[1], answer);
        }
      }
    }
  }

  // 表形式（マークシート形式）の解答を検出
  // 例: "| 1 | 2 | 3 |" の後に "| A | B | C |" のような形式
  if (answers.size === 0) {
    // パイプ区切りの表形式を検出
    for (let i = 0; i < lines.length - 1; i++) {
      const line = lines[i].trim();
      // 問題番号の行を検出（例: "| 1 | 2 | 3 |"）
      const questionNumbers = line.match(/\|\s*(\d+)\s*\|/g);
      if (questionNumbers && questionNumbers.length >= 3) {
        // 次の行が解答の可能性をチェック
        const nextLine = lines[i + 1].trim();
        const answerValues = nextLine.match(/\|\s*([A-Za-z0-9あ-んア-ン一-龯]+)\s*\|/g);
        if (answerValues && answerValues.length === questionNumbers.length) {
          // 問題番号と解答を抽出
          const qNums = questionNumbers.map(m => {
            const numMatch = m.match(/(\d+)/);
            return numMatch ? numMatch[1] : null;
          }).filter(n => n !== null);
          
          const ansVals = answerValues.map(m => {
            const valMatch = m.match(/\|\s*([A-Za-z0-9あ-んア-ン一-龯]+)\s*/);
            return valMatch ? valMatch[1].trim() : null;
          }).filter(a => a !== null && a.length <= 10);
          
          if (qNums.length === ansVals.length) {
            for (let j = 0; j < qNums.length; j++) {
              if (qNums[j] && ansVals[j]) {
                answers.set(qNums[j], ansVals[j]);
              }
            }
          }
        }
      }
    }
  }

  // スペース区切りの表形式を検出
  if (answers.size === 0) {
    for (const line of lines) {
      // 複数の数字が並んでいる行を検出
      const numbers = line.match(/\b(\d+)\b/g);
      if (numbers && numbers.length >= 5) {
        // 次の行に解答がある可能性をチェック（同じインデックスで）
        const lineIndex = lines.indexOf(line);
        if (lineIndex < lines.length - 1) {
          const nextLine = lines[lineIndex + 1];
          const values = nextLine.match(/\b([A-Za-z0-9あ-んア-ン一-龯]+)\b/g);
          if (values && values.length === numbers.length) {
            for (let i = 0; i < Math.min(numbers.length, values.length); i++) {
              const val = values[i].trim();
              if (val && val.length <= 10 && /^[A-Za-z0-9あ-んア-ン一-龯]+$/.test(val)) {
                answers.set(numbers[i], val);
              }
            }
          }
        }
      }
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


