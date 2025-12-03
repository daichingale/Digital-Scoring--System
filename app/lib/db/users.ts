/**
 * ユーザー管理用のデータベース操作
 * 現在はIndexedDBを使用（将来的にサーバーサイドDBに移行可能）
 */

import { openDB, DBSchema, IDBPDatabase } from 'idb';

export type UserRole = 'admin' | 'teacher' | 'viewer';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
}

interface UsersDB extends DBSchema {
  users: {
    key: string;
    value: User;
    indexes: { 'by-email': string };
  };
}

let dbPromise: Promise<IDBPDatabase<UsersDB>> | null = null;

function getDB(): Promise<IDBPDatabase<UsersDB>> {
  if (!dbPromise) {
    dbPromise = openDB<UsersDB>('users-db', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('users')) {
          const store = db.createObjectStore('users', { keyPath: 'id' });
          store.createIndex('by-email', 'email', { unique: true });
        }
      },
    });
  }
  return dbPromise;
}

/**
 * すべてのユーザーを取得
 */
export async function getAllUsers(): Promise<User[]> {
  const db = await getDB();
  return db.getAll('users');
}

/**
 * ユーザーをIDで取得
 */
export async function getUserById(id: string): Promise<User | undefined> {
  const db = await getDB();
  return db.get('users', id);
}

/**
 * ユーザーをメールアドレスで取得
 */
export async function getUserByEmail(email: string): Promise<User | undefined> {
  const db = await getDB();
  const tx = db.transaction('users', 'readonly');
  const index = tx.store.index('by-email');
  return index.get(email);
}

/**
 * ユーザーを作成
 */
export async function createUser(user: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): Promise<User> {
  const db = await getDB();
  const id = `user-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const now = new Date().toISOString();
  const newUser: User = {
    ...user,
    id,
    createdAt: now,
    updatedAt: now,
  };
  await db.add('users', newUser);
  return newUser;
}

/**
 * ユーザーを更新
 */
export async function updateUser(id: string, updates: Partial<Omit<User, 'id' | 'createdAt'>>): Promise<User> {
  const db = await getDB();
  const existing = await db.get('users', id);
  if (!existing) {
    throw new Error('User not found');
  }
  const updated: User = {
    ...existing,
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  await db.put('users', updated);
  return updated;
}

/**
 * ユーザーを削除
 */
export async function deleteUser(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('users', id);
}

/**
 * ユーザーのパスワードを検証
 */
export async function verifyUserPassword(email: string, password: string): Promise<User | null> {
  const user = await getUserByEmail(email);
  if (!user || !user.isActive) {
    return null;
  }
  
  // bcryptjsを使用してパスワードを検証
  const { verifyPassword } = await import('@/app/lib/utils/password');
  const isValid = await verifyPassword(password, user.passwordHash);
  
  return isValid ? user : null;
}


