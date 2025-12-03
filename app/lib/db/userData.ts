/**
 * ユーザーごとのデータ分離
 * 各ストアにuserIdフィールドを追加してデータを分離
 */

import { openDB, DBSchema, IDBPDatabase } from 'idb';

/**
 * ユーザーIDでデータをフィルタリングするヘルパー関数
 */
export function filterByUserId<T extends { userId?: string }>(
  items: T[],
  userId: string | null | undefined
): T[] {
  if (!userId) return [];
  return items.filter((item) => item.userId === userId);
}

/**
 * データにuserIdを設定するヘルパー関数
 */
export function setUserId<T extends { userId?: string }>(
  item: T,
  userId: string | null | undefined
): T {
  if (!userId) {
    throw new Error('User ID is required');
  }
  return { ...item, userId };
}

/**
 * 複数のデータにuserIdを設定するヘルパー関数
 */
export function setUserIdForItems<T extends { userId?: string }>(
  items: T[],
  userId: string | null | undefined
): T[] {
  if (!userId) {
    throw new Error('User ID is required');
  }
  return items.map((item) => ({ ...item, userId }));
}


