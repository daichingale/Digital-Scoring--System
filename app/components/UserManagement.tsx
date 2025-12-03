'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { getAllUsers, createUser, updateUser, deleteUser, User, UserRole } from '@/app/lib/db/users';
import { hashPassword } from '@/app/lib/utils/password';

export function UserManagement() {
  const { data: session } = useSession();
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    email: '',
    name: '',
    password: '',
    role: 'teacher' as UserRole,
  });
  const [error, setError] = useState<string | null>(null);

  // 管理者権限チェック
  const isAdmin = (session?.user as any)?.role === 'admin';

  useEffect(() => {
    if (isAdmin) {
      loadUsers();
    }
  }, [isAdmin]);

  const loadUsers = async () => {
    try {
      setIsLoading(true);
      const allUsers = await getAllUsers();
      setUsers(allUsers);
    } catch (e) {
      console.error('Failed to load users:', e);
      setError('ユーザーの読み込みに失敗しました');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!formData.email || !formData.name || !formData.password) {
      setError('すべての項目を入力してください');
      return;
    }

    try {
      setError(null);
      const passwordHash = await hashPassword(formData.password);
      await createUser({
        email: formData.email,
        name: formData.name,
        passwordHash,
        role: formData.role,
        isActive: true,
      });
      await loadUsers();
      setFormData({ email: '', name: '', password: '', role: 'teacher' });
      setIsCreating(false);
    } catch (e) {
      console.error('Failed to create user:', e);
      setError('ユーザーの作成に失敗しました: ' + (e instanceof Error ? e.message : '不明なエラー'));
    }
  };

  const handleUpdate = async (id: string) => {
    try {
      setError(null);
      const updates: any = {
        email: formData.email,
        name: formData.name,
        role: formData.role,
      };
      
      if (formData.password) {
        updates.passwordHash = await hashPassword(formData.password);
      }
      
      await updateUser(id, updates);
      await loadUsers();
      setEditingId(null);
      setFormData({ email: '', name: '', password: '', role: 'teacher' });
    } catch (e) {
      console.error('Failed to update user:', e);
      setError('ユーザーの更新に失敗しました: ' + (e instanceof Error ? e.message : '不明なエラー'));
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('このユーザーを削除しますか？この操作は取り消せません。')) {
      return;
    }

    try {
      setError(null);
      await deleteUser(id);
      await loadUsers();
    } catch (e) {
      console.error('Failed to delete user:', e);
      setError('ユーザーの削除に失敗しました: ' + (e instanceof Error ? e.message : '不明なエラー'));
    }
  };

  const handleToggleActive = async (user: User) => {
    try {
      setError(null);
      await updateUser(user.id, { isActive: !user.isActive });
      await loadUsers();
    } catch (e) {
      console.error('Failed to toggle user active:', e);
      setError('ユーザーの状態更新に失敗しました');
    }
  };

  const startEdit = (user: User) => {
    setEditingId(user.id);
    setFormData({
      email: user.email,
      name: user.name,
      password: '',
      role: user.role,
    });
    setIsCreating(false);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setIsCreating(false);
    setFormData({ email: '', name: '', password: '', role: 'teacher' });
    setError(null);
  };

  if (!isAdmin) {
    return (
      <div className="bg-[#252525] border border-[#3a3a3a] rounded p-4 text-sm text-[#a0a0a0]">
        この機能は管理者のみが利用できます。
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="bg-[#252525] border border-[#3a3a3a] rounded p-4 text-sm text-[#a0a0a0]">
        読み込み中...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-[#e0e0e0]">ユーザー管理</h2>
        <button
          onClick={() => {
            setIsCreating(true);
            setEditingId(null);
            setFormData({ email: '', name: '', password: '', role: 'teacher' });
            setError(null);
          }}
          className="px-4 py-2 bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors text-sm font-medium"
        >
          新規ユーザー作成
        </button>
      </div>

      {error && (
        <div className="bg-red-900/20 border border-red-700 text-red-300 px-3 py-2 rounded text-sm">
          {error}
        </div>
      )}

      {/* 作成/編集フォーム */}
      {(isCreating || editingId) && (
        <div className="bg-[#252525] border border-[#3a3a3a] rounded p-4 space-y-4">
          <h3 className="text-base font-semibold text-[#e0e0e0]">
            {editingId ? 'ユーザーを編集' : '新規ユーザー作成'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5 text-[#a0a0a0]">メールアドレス *</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#1a1a1a] text-[#e0e0e0] text-sm focus:outline-none focus:ring-1 focus:ring-[#ff764d]"
                placeholder="user@example.com"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5 text-[#a0a0a0]">名前 *</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#1a1a1a] text-[#e0e0e0] text-sm focus:outline-none focus:ring-1 focus:ring-[#ff764d]"
                placeholder="山田 太郎"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5 text-[#a0a0a0]">
                パスワード {editingId ? '(変更する場合のみ)' : '*'}
              </label>
              <input
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#1a1a1a] text-[#e0e0e0] text-sm focus:outline-none focus:ring-1 focus:ring-[#ff764d]"
                placeholder={editingId ? '変更しない場合は空欄' : 'パスワード'}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5 text-[#a0a0a0]">ロール *</label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
                className="w-full px-3 py-2 border border-[#3a3a3a] rounded bg-[#1a1a1a] text-[#e0e0e0] text-sm focus:outline-none focus:ring-1 focus:ring-[#ff764d]"
              >
                <option value="admin">管理者</option>
                <option value="teacher">教員</option>
                <option value="viewer">閲覧者</option>
              </select>
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button
              onClick={cancelEdit}
              className="px-4 py-2 bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] transition-colors text-sm"
            >
              キャンセル
            </button>
            <button
              onClick={() => editingId ? handleUpdate(editingId) : handleCreate()}
              className="px-4 py-2 bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors text-sm"
            >
              {editingId ? '更新' : '作成'}
            </button>
          </div>
        </div>
      )}

      {/* ユーザー一覧 */}
      <div className="bg-[#252525] border border-[#3a3a3a] rounded overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-[#1a1a1a] border-b border-[#3a3a3a]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-[#a0a0a0]">メールアドレス</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-[#a0a0a0]">名前</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-[#a0a0a0]">ロール</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-[#a0a0a0]">状態</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-[#a0a0a0]">作成日</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-[#a0a0a0]">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#3a3a3a]">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#707070]">
                    ユーザーが登録されていません
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id} className="hover:bg-[#1a1a1a]">
                    <td className="px-4 py-3 text-[#e0e0e0]">{user.email}</td>
                    <td className="px-4 py-3 text-[#e0e0e0]">{user.name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-1 rounded text-xs font-medium ${
                          user.role === 'admin'
                            ? 'bg-[#ff764d]/20 text-[#ff764d] border border-[#ff764d]/30'
                            : user.role === 'teacher'
                            ? 'bg-[#4ade80]/20 text-[#4ade80] border border-[#4ade80]/30'
                            : 'bg-[#a0a0a0]/20 text-[#a0a0a0] border border-[#a0a0a0]/30'
                        }`}
                      >
                        {user.role === 'admin' ? '管理者' : user.role === 'teacher' ? '教員' : '閲覧者'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-1 rounded text-xs font-medium ${
                          user.isActive
                            ? 'bg-[#4ade80]/20 text-[#4ade80] border border-[#4ade80]/30'
                            : 'bg-[#707070]/20 text-[#707070] border border-[#707070]/30'
                        }`}
                      >
                        {user.isActive ? '有効' : '無効'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#a0a0a0] text-xs">
                      {new Date(user.createdAt).toLocaleDateString('ja-JP')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex gap-2 justify-end">
                        <button
                          onClick={() => startEdit(user)}
                          className="px-2 py-1 bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors text-xs"
                        >
                          編集
                        </button>
                        <button
                          onClick={() => handleToggleActive(user)}
                          className={`px-2 py-1 border rounded text-xs transition-colors ${
                            user.isActive
                              ? 'bg-[#2d2d2d] border-[#3a3a3a] text-[#e0e0e0] hover:bg-[#444444]'
                              : 'bg-[#4ade80]/20 border-[#4ade80]/30 text-[#4ade80] hover:bg-[#4ade80]/30'
                          }`}
                        >
                          {user.isActive ? '無効化' : '有効化'}
                        </button>
                        {user.id !== (session?.user as any)?.id && (
                          <button
                            onClick={() => handleDelete(user.id)}
                            className="px-2 py-1 bg-[#ef4444]/20 border border-[#ef4444]/30 text-[#ef4444] rounded hover:bg-[#ef4444]/30 transition-colors text-xs"
                          >
                            削除
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}


