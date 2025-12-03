/**
 * ユーザーごとのデータ分離を管理するカスタムフック
 */
import { useSession } from 'next-auth/react';
import { filterByUserId, setUserId } from '@/app/lib/db/userData';

export function useUserData() {
  const { data: session } = useSession();
  const userId = (session?.user as any)?.id || null;
  const userRole = (session?.user as any)?.role || null;

  /**
   * データをユーザーIDでフィルタリング
   */
  const filterByUser = <T extends { userId?: string }>(items: T[]): T[] => {
    if (!userId) return [];
    return filterByUserId(items, userId);
  };

  /**
   * データにユーザーIDを設定
   */
  const addUserId = <T extends { userId?: string }>(item: T): T => {
    if (!userId) {
      throw new Error('User ID is required. Please log in.');
    }
    return setUserId(item, userId);
  };

  /**
   * 管理者かどうか
   */
  const isAdmin = userRole === 'admin';

  /**
   * 教員以上かどうか（管理者または教員）
   */
  const isTeacherOrAdmin = userRole === 'admin' || userRole === 'teacher';

  return {
    userId,
    userRole,
    isAdmin,
    isTeacherOrAdmin,
    filterByUser,
    addUserId,
  };
}


