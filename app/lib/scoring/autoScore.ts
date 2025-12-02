/**
 * 自動採点機能
 * OCR結果と解答テンプレートを比較して自動採点
 */

import { AnswerTemplate, AnswerItem } from '@/app/store/answerTemplateStore';
import { extractQuestionNumber, createQuestionKey, parseQuestionKey } from '@/app/lib/parsers/questionParser';

export interface ScoringResult {
  majorNumber?: number;
  questionNumber: number;
  correctAnswer: string;
  studentAnswer: string;
  isCorrect: boolean;
  points: number;
  earnedPoints: number;
}

export interface AutoScoreResult {
  totalPoints: number;
  earnedPoints: number;
  percentage: number;
  results: ScoringResult[];
  errors: string[]; // 読み取りエラーなど
}

/**
 * OCR結果から解答を抽出
 * 大問・小問番号と解答のペアを抽出する
 */
export function extractAnswersFromOCR(ocrText: string): Map<string, string> {
  const answers = new Map<string, string>();
  const lines = ocrText.split('\n');
  
  let currentMajorNumber: number | undefined;
  
  for (const line of lines) {
    // 大問の検出
    const majorMatch = line.match(/大問\s*(\d+)/);
    if (majorMatch) {
      currentMajorNumber = parseInt(majorMatch[1], 10);
      continue;
    }
    
    // パターン1: "大問1 (1) A" または "1-1: A"
    const pattern1 = /(?:大問\s*(\d+)[\s\-\(（](\d+)[\)）]|(\d+)[\-\.](\d+))[:：]\s*([A-Za-z0-9あ-んア-ン一-龯]+)/;
    let match = line.match(pattern1);
    if (match) {
      const majorNum = match[1] ? parseInt(match[1], 10) : (match[3] ? parseInt(match[3], 10) : currentMajorNumber);
      const minorNum = parseInt(match[2] || match[4] || '0', 10);
      const answer = match[5].trim();
      if (minorNum > 0 && answer) {
        const key = createQuestionKey(majorNum, minorNum);
        answers.set(key, normalizeAnswer(answer));
      }
      continue;
    }
    
    // パターン2: "問題1: A" または "1. A" 形式
    const pattern2 = /(?:問題|問|Q)?\s*(\d+)[:：.]\s*([A-Za-z0-9あ-んア-ン一-龯]+)/;
    match = line.match(pattern2);
    if (match) {
      const questionNum = parseInt(match[1], 10);
      const answer = match[2].trim();
      if (questionNum > 0 && answer) {
        const key = currentMajorNumber !== undefined 
          ? createQuestionKey(currentMajorNumber, questionNum)
          : questionNum.toString();
        answers.set(key, normalizeAnswer(answer));
      }
      continue;
    }
    
    // パターン3: 行ごとに "1 A" 形式
    const pattern3 = /^(\d+)\s+([A-Za-z0-9あ-んア-ン一-龯]+)/;
    match = line.match(pattern3);
    if (match) {
      const questionNum = parseInt(match[1], 10);
      const answer = match[2].trim();
      if (questionNum > 0 && answer) {
        const key = currentMajorNumber !== undefined 
          ? createQuestionKey(currentMajorNumber, questionNum)
          : questionNum.toString();
        answers.set(key, normalizeAnswer(answer));
      }
    }
  }
  
  return answers;
}

/**
 * 解答を正規化（大文字小文字、スペース、全角半角の統一）
 */
function normalizeAnswer(answer: string): string {
  return answer
    .trim()
    .replace(/\s+/g, ' ') // 複数のスペースを1つに
    .replace(/[　]/g, ' ') // 全角スペースを半角に
    .toUpperCase(); // 大文字に統一（必要に応じて調整）
}

/**
 * 解答を比較（柔軟なマッチング）
 */
function compareAnswers(correct: string, student: string, strict: boolean = false): boolean {
  const normalizedCorrect = normalizeAnswer(correct);
  const normalizedStudent = normalizeAnswer(student);
  
  if (strict) {
    return normalizedCorrect === normalizedStudent;
  }
  
  // 柔軟な比較
  // 1. 完全一致
  if (normalizedCorrect === normalizedStudent) return true;
  
  // 2. 部分一致（学生の解答が正解を含む）
  if (normalizedCorrect.includes(normalizedStudent) || normalizedStudent.includes(normalizedCorrect)) {
    return true;
  }
  
  // 3. 数字の比較（"42" と "42.0" など）
  const correctNum = parseFloat(normalizedCorrect);
  const studentNum = parseFloat(normalizedStudent);
  if (!isNaN(correctNum) && !isNaN(studentNum)) {
    return Math.abs(correctNum - studentNum) < 0.01;
  }
  
  return false;
}

/**
 * 自動採点を実行
 */
export function autoScore(
  ocrText: string,
  template: AnswerTemplate,
  strictMode: boolean = false
): AutoScoreResult {
  const studentAnswers = extractAnswersFromOCR(ocrText);
  const results: ScoringResult[] = [];
  const errors: string[] = [];
  
  let totalPoints = 0;
  let earnedPoints = 0;
  
  for (const answerItem of template.answers) {
    const questionKey = createQuestionKey(answerItem.majorNumber, answerItem.questionNumber);
    const correctAnswer = answerItem.answer;
    const points = answerItem.points || 1;
    
    totalPoints += points;
    
    const studentAnswer = studentAnswers.get(questionKey);
    
    if (!studentAnswer) {
      // 解答が見つからない
      const questionLabel = answerItem.majorNumber !== undefined
        ? `大問${answerItem.majorNumber} (${answerItem.questionNumber})`
        : `問題${answerItem.questionNumber}`;
      
      results.push({
        majorNumber: answerItem.majorNumber,
        questionNumber: answerItem.questionNumber,
        correctAnswer,
        studentAnswer: '(未回答)',
        isCorrect: false,
        points,
        earnedPoints: 0,
      });
      errors.push(`${questionLabel}: 解答が見つかりませんでした`);
      continue;
    }
    
    const isCorrect = compareAnswers(correctAnswer, studentAnswer, strictMode);
    const earned = isCorrect ? points : 0;
    earnedPoints += earned;
    
    results.push({
      majorNumber: answerItem.majorNumber,
      questionNumber: answerItem.questionNumber,
      correctAnswer,
      studentAnswer,
      isCorrect,
      points,
      earnedPoints: earned,
    });
  }
  
  const percentage = totalPoints > 0 ? (earnedPoints / totalPoints) * 100 : 0;
  
  return {
    totalPoints,
    earnedPoints,
    percentage: Math.round(percentage * 100) / 100,
    results,
    errors,
  };
}

/**
 * 解答テンプレートを簡単に作成するヘルパー関数
 */
export function createSimpleTemplate(
  name: string,
  answers: string[],
  pointsPerQuestion: number = 1
): Omit<AnswerTemplate, 'id' | 'createdAt' | 'updatedAt'> {
  const answerItems: AnswerItem[] = answers.map((answer, index) => ({
    questionNumber: index + 1,
    answer: answer.trim(),
    points: pointsPerQuestion,
  }));
  
  const totalPoints = answerItems.reduce((sum, item) => sum + (item.points || 1), 0);
  
  return {
    name,
    answers: answerItems,
    totalPoints,
  };
}

