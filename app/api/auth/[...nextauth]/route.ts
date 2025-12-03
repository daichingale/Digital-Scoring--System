/**
 * NextAuth.js 認証設定
 * 簡易実装: 本番環境ではデータベース連携が必要
 */

import NextAuth, { type NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { logServerAuditEvent, AuditEventType } from '@/app/lib/security/audit';
import { checkRateLimit, loginRateLimiter, getClientIP } from '@/app/lib/security/rateLimit';
import { verifyPassword } from '@/app/lib/utils/password';
import { getUserByEmail, verifyUserPassword } from '@/app/lib/db/users';

// 環境変数から管理者アカウントを読み込む（後方互換性のため）
const getAdminUser = () => {
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@example.com';
  const adminPasswordHash = process.env.ADMIN_PASSWORD_HASH || '';
  
  if (!adminPasswordHash) {
    return null;
  }
  
  return {
    id: 'admin-1',
    email: adminEmail,
    password: adminPasswordHash,
    role: 'admin' as const,
    name: '管理者',
  };
};

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const ip = getClientIP(req);
        const rateLimitKey = `login:${ip}`;

        // レート制限チェック
        const rateLimit = await checkRateLimit(loginRateLimiter, rateLimitKey);
        if (!rateLimit.allowed) {
          const userAgent = req?.headers?.['user-agent'] || 
                          (typeof req?.headers?.get === 'function' ? req.headers.get('user-agent') : null);
          await logServerAuditEvent(
            AuditEventType.UNAUTHORIZED_ACCESS,
            null,
            'auth',
            'login_attempt_rate_limited',
            ip,
            userAgent || undefined,
            { email: credentials.email },
            false,
            'レート制限によりログインがブロックされました'
          );
          throw new Error('ログイン試行回数が多すぎます。しばらく待ってから再試行してください。');
        }

        // IndexedDBからユーザーを取得（クライアントサイドのため、サーバーサイドでは環境変数の管理者アカウントをチェック）
        // 注意: サーバーサイドではIndexedDBにアクセスできないため、環境変数の管理者アカウントを優先
        let user: { id: string; email: string; password: string; role: string; name: string } | null = null;
        
        // まず環境変数の管理者アカウントをチェック
        const adminUser = getAdminUser();
        if (adminUser && adminUser.email === credentials.email) {
          user = adminUser;
        } else {
          // IndexedDBからユーザーを取得（クライアントサイドAPI経由で実装する必要がある）
          // 現在はサーバーサイドでIndexedDBにアクセスできないため、環境変数の管理者のみサポート
          // 将来的にはサーバーサイドデータベースに移行
        }
        
        // デバッグログ
        if (process.env.NODE_ENV === 'development') {
          console.log('Login attempt:', {
            email: credentials.email,
            userFound: !!user,
            hasPasswordHash: user ? !!user.password : false,
          });
        }

        if (!user) {
          const userAgent = req?.headers?.['user-agent'] || 
                          (typeof req?.headers?.get === 'function' ? req.headers.get('user-agent') : null);
          await logServerAuditEvent(
            AuditEventType.UNAUTHORIZED_ACCESS,
            null,
            'auth',
            'login_failed',
            ip,
            userAgent || undefined,
            { email: credentials.email },
            false,
            'ユーザーが見つかりません'
          );
          return null;
        }

        // パスワード検証
        if (!user.password) {
          if (process.env.NODE_ENV === 'development') {
            console.error('パスワードハッシュが設定されていません');
          }
          await logServerAuditEvent(
            AuditEventType.UNAUTHORIZED_ACCESS,
            user.id,
            'auth',
            'login_failed',
            ip,
            req?.headers?.['user-agent'],
            { email: credentials.email },
            false,
            'パスワードハッシュが設定されていません'
          );
          return null;
        }
        
        const isValid = await verifyPassword(credentials.password, user.password);
        
        if (process.env.NODE_ENV === 'development') {
          console.log('Password verification:', { isValid });
        }
        
        if (!isValid) {
          const userAgent = req?.headers?.['user-agent'] || 
                          (typeof req?.headers?.get === 'function' ? req.headers.get('user-agent') : null);
          await logServerAuditEvent(
            AuditEventType.UNAUTHORIZED_ACCESS,
            user.id,
            'auth',
            'login_failed',
            ip,
            userAgent || undefined,
            { email: credentials.email },
            false,
            'パスワードが正しくありません'
          );
          return null;
        }

        // ログイン成功
        const userAgent = req?.headers?.['user-agent'] || 
                        (typeof req?.headers?.get === 'function' ? req.headers.get('user-agent') : null);
        await logServerAuditEvent(
          AuditEventType.LOGIN,
          user.id,
          'auth',
          'login_success',
          ip,
          userAgent || undefined,
          { email: credentials.email },
          true
        );

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
  session: {
    strategy: 'jwt',
    maxAge: 8 * 60 * 60, // 8時間
  },
  pages: {
    signIn: '/auth/signin',
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = (user as any).role;
        token.id = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).role = token.role;
        (session.user as any).id = token.id;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET || (process.env.NODE_ENV === 'development' ? 'development-secret-key-change-in-production' : undefined),
};

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };

