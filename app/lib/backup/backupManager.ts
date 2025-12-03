import { ResultRecord } from '@/app/store/resultStore';
import { AnswerTemplate } from '@/app/store/answerTemplateStore';
import { LayoutTemplate } from '@/app/store/layoutTemplateStore';

/**
 * バックアップデータの構造
 */
export interface BackupData {
  version: string;
  timestamp: string;
  results: ResultRecord[];
  templates: AnswerTemplate[];
  layoutTemplates: LayoutTemplate[];
  metadata: {
    totalRecords: number;
    totalTemplates: number;
    totalLayoutTemplates: number;
  };
}

/**
 * バックアップをJSON形式でエクスポート
 */
export function exportBackupAsJSON(backup: BackupData): string {
  return JSON.stringify(backup, null, 2);
}

/**
 * バックアップをCSV形式でエクスポート（結果データのみ）
 */
export function exportBackupAsCSV(backup: BackupData): string {
  const header = [
    'class',
    'number',
    'studentName',
    'testName',
    'earnedPoints',
    'totalPoints',
    'percentage',
    'examDate',
    'scoredAt',
  ];

  const rows = backup.results.map((r) => [
    r.className ?? '',
    r.studentNumber ?? '',
    r.studentName ?? '',
    r.testName ?? '',
    r.earnedPoints,
    r.totalPoints,
    r.percentage,
    r.examDate ?? '',
    r.scoredAt,
  ]);

  const lines = [
    header.join(','),
    ...rows.map((cols) =>
      cols
        .map((c) => {
          const v = String(c ?? '');
          if (v.includes(',') || v.includes('\n') || v.includes('"')) {
            return `"${v.replace(/"/g, '""')}"`;
          }
          return v;
        })
        .join(',')
    ),
  ];

  return `\uFEFF${lines.join('\n')}`;
}

/**
 * JSONファイルからバックアップをインポート
 */
export function importBackupFromJSON(json: string): BackupData | null {
  try {
    const data = JSON.parse(json);
    
    // バージョンチェック
    if (!data.version || !data.timestamp) {
      return null;
    }

    return {
      version: data.version,
      timestamp: data.timestamp,
      results: data.results || [],
      templates: data.templates || [],
      layoutTemplates: data.layoutTemplates || [],
      metadata: data.metadata || {
        totalRecords: (data.results || []).length,
        totalTemplates: (data.templates || []).length,
        totalLayoutTemplates: (data.layoutTemplates || []).length,
      },
    };
  } catch (error) {
    console.error('Import error:', error);
    return null;
  }
}

/**
 * バックアップ復元オプション
 */
export interface RestoreOptions {
  onResults: (results: ResultRecord[]) => void;
  onTemplates: (templates: AnswerTemplate[]) => void;
  onLayoutTemplates: (templates: LayoutTemplate[]) => void;
}

/**
 * バックアップ復元結果
 */
export interface RestoreResult {
  success: boolean;
  restored: {
    results: number;
    templates: number;
    layoutTemplates: number;
  };
  errors: string[];
}

/**
 * バックアップを復元
 */
export function restoreBackup(
  backup: BackupData,
  options: RestoreOptions
): RestoreResult {
  const errors: string[] = [];
  let resultsCount = 0;
  let templatesCount = 0;
  let layoutTemplatesCount = 0;

  try {
    // 結果を復元
    if (backup.results && backup.results.length > 0) {
      try {
        options.onResults(backup.results);
        resultsCount = backup.results.length;
      } catch (e) {
        errors.push(`結果の復元に失敗: ${e instanceof Error ? e.message : '不明なエラー'}`);
      }
    }

    // テンプレートを復元
    if (backup.templates && backup.templates.length > 0) {
      try {
        options.onTemplates(backup.templates);
        templatesCount = backup.templates.length;
      } catch (e) {
        errors.push(`テンプレートの復元に失敗: ${e instanceof Error ? e.message : '不明なエラー'}`);
      }
    }

    // レイアウトテンプレートを復元
    if (backup.layoutTemplates && backup.layoutTemplates.length > 0) {
      try {
        options.onLayoutTemplates(backup.layoutTemplates);
        layoutTemplatesCount = backup.layoutTemplates.length;
      } catch (e) {
        errors.push(`レイアウトテンプレートの復元に失敗: ${e instanceof Error ? e.message : '不明なエラー'}`);
      }
    }
  } catch (e) {
    errors.push(`復元処理中にエラーが発生: ${e instanceof Error ? e.message : '不明なエラー'}`);
  }

  return {
    success: errors.length === 0,
    restored: {
      results: resultsCount,
      templates: templatesCount,
      layoutTemplates: layoutTemplatesCount,
    },
    errors,
  };
}

/**
 * バックアップを作成
 */
export function createBackup(
  results: ResultRecord[],
  templates: AnswerTemplate[],
  layoutTemplates: LayoutTemplate[]
): BackupData {
  return {
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    results,
    templates,
    layoutTemplates,
    metadata: {
      totalRecords: results.length,
      totalTemplates: templates.length,
      totalLayoutTemplates: layoutTemplates.length,
    },
  };
}

/**
 * 自動バックアップマネージャー
 */
export class AutoBackupManager {
  private intervalId: NodeJS.Timeout | null = null;
  private intervalMinutes: number;

  constructor(intervalMinutes: number = 60) {
    this.intervalMinutes = intervalMinutes;
  }

  start(
    onBackup: (backup: BackupData) => void,
    onError?: (error: Error) => void
  ): void {
    if (this.intervalId) {
      this.stop();
    }

    const intervalMs = this.intervalMinutes * 60 * 1000;
    this.intervalId = setInterval(() => {
      try {
        // ストアからデータを取得してバックアップを作成
        // 注意: この実装では、ストアのインスタンスを直接取得できないため、
        // 呼び出し側でデータを渡す必要があります
        // ここではプレースホルダーとして空のバックアップを作成
        const backup: BackupData = {
          version: '1.0.0',
          timestamp: new Date().toISOString(),
          results: [],
          templates: [],
          layoutTemplates: [],
          metadata: {
            totalRecords: 0,
            totalTemplates: 0,
            totalLayoutTemplates: 0,
          },
        };
        onBackup(backup);
      } catch (error) {
        if (onError) {
          onError(error instanceof Error ? error : new Error(String(error)));
        }
      }
    }, intervalMs);
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  setInterval(minutes: number): void {
    this.intervalMinutes = minutes;
    // 実行中の場合は再起動が必要
    if (this.intervalId) {
      this.stop();
    }
  }
}
