import { z } from 'zod';
import { ResultRecord } from '@/app/store/resultStore';
import { AnswerTemplate } from '@/app/store/answerTemplateStore';
import { LayoutTemplate, NormalizedBox } from '@/app/store/layoutTemplateStore';
import { ScoringImage, QuestionBox } from '@/app/store/scoringStore';

/**
 * データ整合性チェック結果
 */
export interface IntegrityCheckResult {
  isValid: boolean;
  errors: Array<{
    type: string;
    message: string;
    data?: unknown;
  }>;
  warnings: Array<{
    type: string;
    message: string;
    data?: unknown;
  }>;
  fixed: Array<{
    type: string;
    message: string;
    data?: unknown;
  }>;
}

/**
 * ResultRecordのバリデーションスキーマ
 */
const ResultRecordSchema = z.object({
  id: z.string().min(1),
  imageId: z.string().min(1),
  className: z.string().optional(),
  studentNumber: z.number().int().positive().optional(),
  studentName: z.string().optional(),
  testName: z.string().optional(),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  templateId: z.string().nullable().optional(),
  totalPoints: z.number().nonnegative(),
  earnedPoints: z.number().nonnegative(),
  percentage: z.number().min(0).max(100),
  scoredAt: z.string(),
});

/**
 * AnswerItemのバリデーションスキーマ
 */
const AnswerItemSchema = z.object({
  majorNumber: z.number().int().positive().optional(),
  questionNumber: z.number().int().positive(),
  answer: z.string().min(1),
  points: z.number().positive().optional(),
});

/**
 * AnswerTemplateのバリデーションスキーマ
 */
const AnswerTemplateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  answers: z.array(AnswerItemSchema).min(1),
  totalPoints: z.number().nonnegative(),
  createdAt: z.date().or(z.string()).transform((val) => {
    if (typeof val === 'string') return new Date(val);
    return val;
  }),
  updatedAt: z.date().or(z.string()).transform((val) => {
    if (typeof val === 'string') return new Date(val);
    return val;
  }),
});

/**
 * NormalizedBoxのバリデーションスキーマ
 */
const NormalizedBoxSchema = z.object({
  id: z.string().min(1),
  majorNumber: z.number().int().positive().optional(),
  questionNumber: z.number().int().positive(),
  xNorm: z.number().min(0).max(1),
  yNorm: z.number().min(0).max(1),
  widthNorm: z.number().min(0).max(1),
  heightNorm: z.number().min(0).max(1),
}).refine(
  (box) => box.xNorm + box.widthNorm <= 1,
  { message: 'xNorm + widthNorm must be <= 1' }
).refine(
  (box) => box.yNorm + box.heightNorm <= 1,
  { message: 'yNorm + heightNorm must be <= 1' }
);

/**
 * LayoutTemplateのバリデーションスキーマ
 */
const LayoutTemplateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  createdAt: z.date().or(z.string()).transform((val) => {
    if (typeof val === 'string') return new Date(val);
    return val;
  }),
  normalizedBoxes: z.array(NormalizedBoxSchema).min(1),
});

/**
 * ResultRecordの整合性チェック
 */
export function validateResultRecord(record: unknown): IntegrityCheckResult {
  const errors: IntegrityCheckResult['errors'] = [];
  const warnings: IntegrityCheckResult['warnings'] = [];
  const fixed: IntegrityCheckResult['fixed'] = [];

  try {
    const parsed = ResultRecordSchema.parse(record);
    
    // 追加の整合性チェック
    if (parsed.earnedPoints > parsed.totalPoints) {
      errors.push({
        type: 'invalid_score',
        message: `得点(${parsed.earnedPoints})が満点(${parsed.totalPoints})を超えています`,
        data: parsed,
      });
    }

    // パーセンテージの再計算チェック
    const expectedPercentage = parsed.totalPoints > 0
      ? Math.round((parsed.earnedPoints / parsed.totalPoints) * 10000) / 100
      : 0;
    
    if (Math.abs(parsed.percentage - expectedPercentage) > 0.01) {
      warnings.push({
        type: 'percentage_mismatch',
        message: `パーセンテージが計算値と一致しません。計算値: ${expectedPercentage}%, 保存値: ${parsed.percentage}%`,
        data: parsed,
      });
    }

    // 日付の妥当性チェック
    try {
      const scoredDate = new Date(parsed.scoredAt);
      if (isNaN(scoredDate.getTime())) {
        errors.push({
          type: 'invalid_date',
          message: '採点日が無効な日付です',
          data: parsed,
        });
      }
    } catch (e) {
      errors.push({
        type: 'invalid_date',
        message: '採点日のパースに失敗しました',
        data: parsed,
      });
    }

    if (parsed.examDate) {
      try {
        const examDate = new Date(parsed.examDate);
        if (isNaN(examDate.getTime())) {
          errors.push({
            type: 'invalid_exam_date',
            message: '実施日が無効な日付です',
            data: parsed,
          });
        }
      } catch (e) {
        errors.push({
          type: 'invalid_exam_date',
          message: '実施日のパースに失敗しました',
          data: parsed,
        });
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      fixed,
    };
  } catch (e) {
    if (e instanceof z.ZodError) {
      return {
        isValid: false,
        errors: e.errors.map((err) => ({
          type: 'validation_error',
          message: `${err.path.join('.')}: ${err.message}`,
          data: record,
        })),
        warnings,
        fixed,
      };
    }
    return {
      isValid: false,
      errors: [{
        type: 'unknown_error',
        message: e instanceof Error ? e.message : '不明なエラー',
        data: record,
      }],
      warnings,
      fixed,
    };
  }
}

/**
 * ResultRecordの修復
 */
export function repairResultRecord(record: unknown): ResultRecord | null {
  const check = validateResultRecord(record);
  
  if (check.isValid) {
    return record as ResultRecord;
  }

  try {
    const parsed = ResultRecordSchema.parse(record);
    
    // 得点の修復
    if (parsed.earnedPoints > parsed.totalPoints) {
      parsed.earnedPoints = parsed.totalPoints;
    }
    if (parsed.earnedPoints < 0) {
      parsed.earnedPoints = 0;
    }

    // パーセンテージの再計算
    parsed.percentage = parsed.totalPoints > 0
      ? Math.round((parsed.earnedPoints / parsed.totalPoints) * 10000) / 100
      : 0;

    // 日付の修復
    try {
      const scoredDate = new Date(parsed.scoredAt);
      if (isNaN(scoredDate.getTime())) {
        parsed.scoredAt = new Date().toISOString();
      }
    } catch {
      parsed.scoredAt = new Date().toISOString();
    }

    if (parsed.examDate) {
      try {
        const examDate = new Date(parsed.examDate);
        if (isNaN(examDate.getTime())) {
          delete parsed.examDate;
        }
      } catch {
        delete parsed.examDate;
      }
    }

    return parsed as ResultRecord;
  } catch {
    return null;
  }
}

/**
 * AnswerTemplateの整合性チェック
 */
export function validateAnswerTemplate(template: unknown): IntegrityCheckResult {
  const errors: IntegrityCheckResult['errors'] = [];
  const warnings: IntegrityCheckResult['warnings'] = [];
  const fixed: IntegrityCheckResult['fixed'] = [];

  try {
    const parsed = AnswerTemplateSchema.parse(template);
    
    // 合計点の再計算チェック
    const calculatedTotal = parsed.answers.reduce(
      (sum, answer) => sum + (answer.points || 1),
      0
    );
    
    if (Math.abs(parsed.totalPoints - calculatedTotal) > 0.01) {
      warnings.push({
        type: 'total_points_mismatch',
        message: `合計点が計算値と一致しません。計算値: ${calculatedTotal}点, 保存値: ${parsed.totalPoints}点`,
        data: parsed,
      });
    }

    // 問番号の重複チェック
    const questionNumbers = parsed.answers.map((a) => a.questionNumber);
    const duplicates = questionNumbers.filter(
      (num, index) => questionNumbers.indexOf(num) !== index
    );
    
    if (duplicates.length > 0) {
      warnings.push({
        type: 'duplicate_question_numbers',
        message: `重複する問番号があります: ${[...new Set(duplicates)].join(', ')}`,
        data: parsed,
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      fixed,
    };
  } catch (e) {
    if (e instanceof z.ZodError) {
      return {
        isValid: false,
        errors: e.errors.map((err) => ({
          type: 'validation_error',
          message: `${err.path.join('.')}: ${err.message}`,
          data: template,
        })),
        warnings,
        fixed,
      };
    }
    return {
      isValid: false,
      errors: [{
        type: 'unknown_error',
        message: e instanceof Error ? e.message : '不明なエラー',
        data: template,
      }],
      warnings,
      fixed,
    };
  }
}

/**
 * AnswerTemplateの修復
 */
export function repairAnswerTemplate(template: unknown): AnswerTemplate | null {
  const check = validateAnswerTemplate(template);
  
  if (check.isValid) {
    return template as AnswerTemplate;
  }

  try {
    const parsed = AnswerTemplateSchema.parse(template);
    
    // 合計点の再計算
    parsed.totalPoints = parsed.answers.reduce(
      (sum, answer) => sum + (answer.points || 1),
      0
    );

    // 問番号の重複を修正（後ろの方をインクリメント）
    const seen = new Set<number>();
    parsed.answers = parsed.answers.map((answer) => {
      let qNum = answer.questionNumber;
      while (seen.has(qNum)) {
        qNum++;
      }
      seen.add(qNum);
      return { ...answer, questionNumber: qNum };
    });

    return parsed as AnswerTemplate;
  } catch {
    return null;
  }
}

/**
 * LayoutTemplateの整合性チェック
 */
export function validateLayoutTemplate(template: unknown): IntegrityCheckResult {
  const errors: IntegrityCheckResult['errors'] = [];
  const warnings: IntegrityCheckResult['warnings'] = [];
  const fixed: IntegrityCheckResult['fixed'] = [];

  try {
    const parsed = LayoutTemplateSchema.parse(template);
    
    // 正規化座標の範囲チェック
    parsed.normalizedBoxes.forEach((box, index) => {
      if (box.xNorm + box.widthNorm > 1) {
        errors.push({
          type: 'out_of_bounds',
          message: `ボックス${index + 1}: xNorm + widthNormが1を超えています`,
          data: box,
        });
      }
      if (box.yNorm + box.heightNorm > 1) {
        errors.push({
          type: 'out_of_bounds',
          message: `ボックス${index + 1}: yNorm + heightNormが1を超えています`,
          data: box,
        });
      }
    });

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      fixed,
    };
  } catch (e) {
    if (e instanceof z.ZodError) {
      return {
        isValid: false,
        errors: e.errors.map((err) => ({
          type: 'validation_error',
          message: `${err.path.join('.')}: ${err.message}`,
          data: template,
        })),
        warnings,
        fixed,
      };
    }
    return {
      isValid: false,
      errors: [{
        type: 'unknown_error',
        message: e instanceof Error ? e.message : '不明なエラー',
        data: template,
      }],
      warnings,
      fixed,
    };
  }
}

/**
 * LayoutTemplateの修復
 */
export function repairLayoutTemplate(template: unknown): LayoutTemplate | null {
  const check = validateLayoutTemplate(template);
  
  if (check.isValid) {
    return template as LayoutTemplate;
  }

  try {
    const parsed = LayoutTemplateSchema.parse(template);
    
    // 正規化座標の範囲を修正
    parsed.normalizedBoxes = parsed.normalizedBoxes.map((box) => {
      let xNorm = Math.max(0, Math.min(1, box.xNorm));
      let yNorm = Math.max(0, Math.min(1, box.yNorm));
      let widthNorm = Math.max(0, Math.min(1, box.widthNorm));
      let heightNorm = Math.max(0, Math.min(1, box.heightNorm));
      
      // 範囲を超えないように調整
      if (xNorm + widthNorm > 1) {
        widthNorm = 1 - xNorm;
      }
      if (yNorm + heightNorm > 1) {
        heightNorm = 1 - yNorm;
      }

      return {
        ...box,
        xNorm,
        yNorm,
        widthNorm,
        heightNorm,
      };
    });

    return parsed as LayoutTemplate;
  } catch {
    return null;
  }
}

/**
 * QuestionBoxのバリデーションスキーマ
 */
const QuestionBoxSchema = z.object({
  id: z.string().min(1),
  majorNumber: z.number().int().positive().optional(),
  questionNumber: z.number().int().positive(),
  xNorm: z.number().min(0).max(1),
  yNorm: z.number().min(0).max(1),
  widthNorm: z.number().min(0).max(1),
  heightNorm: z.number().min(0).max(1),
}).refine(
  (box) => box.xNorm + box.widthNorm <= 1,
  { message: 'xNorm + widthNorm must be <= 1' }
).refine(
  (box) => box.yNorm + box.heightNorm <= 1,
  { message: 'yNorm + heightNorm must be <= 1' }
);

/**
 * ScoringImageのバリデーションスキーマ（簡易版、Fileオブジェクトは検証しない）
 */
const ScoringImageSchema = z.object({
  id: z.string().min(1),
  url: z.string().min(1),
  rotation: z.number().int().min(0).max(360).optional(),
  ocrResult: z.string().optional(),
  score: z.number().nonnegative().optional(),
  notes: z.string().optional(),
  processedAt: z.date().or(z.string()).optional(),
  className: z.string().optional(),
  studentNumber: z.number().int().positive().optional(),
  studentName: z.string().optional(),
  testName: z.string().optional(),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  userId: z.string().optional(),
  questionBoxes: z.array(QuestionBoxSchema).optional(),
});

/**
 * QuestionBoxの整合性チェック
 */
export function validateQuestionBox(box: unknown): IntegrityCheckResult {
  const errors: IntegrityCheckResult['errors'] = [];
  const warnings: IntegrityCheckResult['warnings'] = [];
  const fixed: IntegrityCheckResult['fixed'] = [];

  try {
    const parsed = QuestionBoxSchema.parse(box);
    
    // 座標の範囲チェック
    if (parsed.xNorm < 0 || parsed.xNorm > 1) {
      errors.push({
        type: 'invalid_x_coordinate',
        message: `xNormが範囲外です: ${parsed.xNorm}`,
        data: parsed,
      });
    }
    
    if (parsed.yNorm < 0 || parsed.yNorm > 1) {
      errors.push({
        type: 'invalid_y_coordinate',
        message: `yNormが範囲外です: ${parsed.yNorm}`,
        data: parsed,
      });
    }
    
    if (parsed.widthNorm <= 0 || parsed.widthNorm > 1) {
      errors.push({
        type: 'invalid_width',
        message: `widthNormが無効です: ${parsed.widthNorm}`,
        data: parsed,
      });
    }
    
    if (parsed.heightNorm <= 0 || parsed.heightNorm > 1) {
      errors.push({
        type: 'invalid_height',
        message: `heightNormが無効です: ${parsed.heightNorm}`,
        data: parsed,
      });
    }
    
    // 範囲外チェック
    if (parsed.xNorm + parsed.widthNorm > 1) {
      errors.push({
        type: 'out_of_bounds',
        message: `xNorm + widthNormが1を超えています: ${parsed.xNorm + parsed.widthNorm}`,
        data: parsed,
      });
    }
    
    if (parsed.yNorm + parsed.heightNorm > 1) {
      errors.push({
        type: 'out_of_bounds',
        message: `yNorm + heightNormが1を超えています: ${parsed.yNorm + parsed.heightNorm}`,
        data: parsed,
      });
    }
    
    // 問番号の妥当性チェック
    if (parsed.questionNumber <= 0) {
      errors.push({
        type: 'invalid_question_number',
        message: `問番号が無効です: ${parsed.questionNumber}`,
        data: parsed,
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      fixed,
    };
  } catch (e) {
    if (e instanceof z.ZodError) {
      return {
        isValid: false,
        errors: e.errors.map((err) => ({
          type: 'validation_error',
          message: `${err.path.join('.')}: ${err.message}`,
          data: box,
        })),
        warnings,
        fixed,
      };
    }
    return {
      isValid: false,
      errors: [{
        type: 'unknown_error',
        message: e instanceof Error ? e.message : '不明なエラー',
        data: box,
      }],
      warnings,
      fixed,
    };
  }
}

/**
 * QuestionBoxの修復
 */
export function repairQuestionBox(box: unknown): QuestionBox | null {
  const check = validateQuestionBox(box);
  
  if (check.isValid) {
    return box as QuestionBox;
  }

  try {
    const parsed = QuestionBoxSchema.parse(box);
    
    // 座標の範囲を修正
    let xNorm = Math.max(0, Math.min(1, parsed.xNorm));
    let yNorm = Math.max(0, Math.min(1, parsed.yNorm));
    let widthNorm = Math.max(0.01, Math.min(1, parsed.widthNorm));
    let heightNorm = Math.max(0.01, Math.min(1, parsed.heightNorm));
    
    // 範囲を超えないように調整
    if (xNorm + widthNorm > 1) {
      widthNorm = Math.max(0.01, 1 - xNorm);
    }
    if (yNorm + heightNorm > 1) {
      heightNorm = Math.max(0.01, 1 - yNorm);
    }
    
    // 問番号の修正
    let questionNumber = parsed.questionNumber;
    if (questionNumber <= 0) {
      questionNumber = 1;
    }

    return {
      ...parsed,
      xNorm,
      yNorm,
      widthNorm,
      heightNorm,
      questionNumber,
    };
  } catch {
    return null;
  }
}

/**
 * ScoringImageの整合性チェック
 */
export function validateScoringImage(image: unknown): IntegrityCheckResult {
  const errors: IntegrityCheckResult['errors'] = [];
  const warnings: IntegrityCheckResult['warnings'] = [];
  const fixed: IntegrityCheckResult['fixed'] = [];

  try {
    const parsed = ScoringImageSchema.parse(image);
    
    // questionBoxesの検証
    if (parsed.questionBoxes && parsed.questionBoxes.length > 0) {
      parsed.questionBoxes.forEach((box, index) => {
        const boxCheck = validateQuestionBox(box);
        if (!boxCheck.isValid) {
          errors.push(...boxCheck.errors.map((err) => ({
            ...err,
            message: `questionBoxes[${index}]: ${err.message}`,
          })));
        }
        warnings.push(...boxCheck.warnings.map((warn) => ({
          ...warn,
          message: `questionBoxes[${index}]: ${warn.message}`,
        })));
      });
    }
    
    // 日付の妥当性チェック
    if (parsed.examDate) {
      try {
        const examDate = new Date(parsed.examDate);
        if (isNaN(examDate.getTime())) {
          errors.push({
            type: 'invalid_exam_date',
            message: '実施日が無効な日付です',
            data: parsed,
          });
        }
      } catch (e) {
        errors.push({
          type: 'invalid_exam_date',
          message: '実施日のパースに失敗しました',
          data: parsed,
        });
      }
    }
    
    // processedAtの妥当性チェック
    if (parsed.processedAt) {
      try {
        const processedDate = typeof parsed.processedAt === 'string'
          ? new Date(parsed.processedAt)
          : parsed.processedAt;
        if (isNaN(processedDate.getTime())) {
          warnings.push({
            type: 'invalid_processed_date',
            message: '処理日が無効な日付です',
            data: parsed,
          });
        }
      } catch (e) {
        warnings.push({
          type: 'invalid_processed_date',
          message: '処理日のパースに失敗しました',
          data: parsed,
        });
      }
    }
    
    // スコアの妥当性チェック
    if (parsed.score !== undefined) {
      if (parsed.score < 0) {
        errors.push({
          type: 'invalid_score',
          message: `スコアが負の値です: ${parsed.score}`,
          data: parsed,
        });
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      fixed,
    };
  } catch (e) {
    if (e instanceof z.ZodError) {
      return {
        isValid: false,
        errors: e.errors.map((err) => ({
          type: 'validation_error',
          message: `${err.path.join('.')}: ${err.message}`,
          data: image,
        })),
        warnings,
        fixed,
      };
    }
    return {
      isValid: false,
      errors: [{
        type: 'unknown_error',
        message: e instanceof Error ? e.message : '不明なエラー',
        data: image,
      }],
      warnings,
      fixed,
    };
  }
}

/**
 * ScoringImageの修復
 */
export function repairScoringImage(image: unknown): ScoringImage | null {
  const check = validateScoringImage(image);
  
  if (check.isValid) {
    return image as ScoringImage;
  }

  try {
    const parsed = ScoringImageSchema.parse(image);
    
    // questionBoxesの修復
    if (parsed.questionBoxes && parsed.questionBoxes.length > 0) {
      parsed.questionBoxes = parsed.questionBoxes
        .map((box) => repairQuestionBox(box))
        .filter((box): box is QuestionBox => box !== null);
    }
    
    // 日付の修復
    if (parsed.examDate) {
      try {
        const examDate = new Date(parsed.examDate);
        if (isNaN(examDate.getTime())) {
          delete parsed.examDate;
        }
      } catch {
        delete parsed.examDate;
      }
    }
    
    // processedAtの修復
    if (parsed.processedAt) {
      try {
        const processedDate = typeof parsed.processedAt === 'string'
          ? new Date(parsed.processedAt)
          : parsed.processedAt;
        if (isNaN(processedDate.getTime())) {
          delete parsed.processedAt;
        }
      } catch {
        delete parsed.processedAt;
      }
    }
    
    // スコアの修復
    if (parsed.score !== undefined && parsed.score < 0) {
      parsed.score = 0;
    }

    return parsed as ScoringImage;
  } catch {
    return null;
  }
}

/**
 * クロスリファレンスチェック（templateId、imageIdなどの存在確認）
 */
export function validateCrossReferences(
  results: ResultRecord[],
  templates: AnswerTemplate[],
  layoutTemplates: LayoutTemplate[]
): IntegrityCheckResult {
  const errors: IntegrityCheckResult['errors'] = [];
  const warnings: IntegrityCheckResult['warnings'] = [];
  const fixed: IntegrityCheckResult['fixed'] = [];

  // templateIdの存在確認
  const templateIds = new Set(templates.map((t) => t.id));
  results.forEach((result, index) => {
    if (result.templateId && !templateIds.has(result.templateId)) {
      errors.push({
        type: 'missing_template',
        message: `結果 #${index + 1}: 参照されているテンプレートID "${result.templateId}" が存在しません`,
        data: result,
      });
    }
  });

  // imageIdの重複チェック（同じimageIdで複数の結果がある場合）
  const imageIdCounts = new Map<string, number>();
  results.forEach((result) => {
    imageIdCounts.set(result.imageId, (imageIdCounts.get(result.imageId) || 0) + 1);
  });
  
  imageIdCounts.forEach((count, imageId) => {
    if (count > 1) {
      warnings.push({
        type: 'duplicate_image_id',
        message: `imageId "${imageId}" が ${count} 件の結果で使用されています`,
        data: { imageId, count },
      });
    }
  });

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    fixed,
  };
}

/**
 * すべてのストアデータの整合性チェック
 */
export function validateAllStores(
  results: ResultRecord[],
  templates: AnswerTemplate[],
  layoutTemplates: LayoutTemplate[],
  images: ScoringImage[] = []
): {
  results: IntegrityCheckResult[];
  templates: IntegrityCheckResult[];
  layoutTemplates: IntegrityCheckResult[];
  images: IntegrityCheckResult[];
  crossReferences: IntegrityCheckResult;
} {
  return {
    results: results.map((r) => validateResultRecord(r)),
    templates: templates.map((t) => validateAnswerTemplate(t)),
    layoutTemplates: layoutTemplates.map((t) => validateLayoutTemplate(t)),
    images: images.map((i) => validateScoringImage(i)),
    crossReferences: validateCrossReferences(results, templates, layoutTemplates),
  };
}


