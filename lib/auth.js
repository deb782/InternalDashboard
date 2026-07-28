import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { query } from '@/lib/db';

export const authOptions = {
  session: { strategy: 'jwt', maxAge: 12 * 60 * 60 }, // 12 hour sessions
  pages: { signIn: '/login' },
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const email = (credentials?.email || '').trim().toLowerCase();
        const password = credentials?.password || '';
        if (!email || !password) return null;

        const { rows } = await query(
          'SELECT id, name, email, password_hash, role, project_id, must_change_password, active FROM users WHERE email = $1',
          [email]
        );
        const user = rows[0];
        if (!user || !user.active) return null;

        const valid = await bcrypt.compare(password, user.password_hash);
        if (!valid) return null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          projectId: user.project_id,
          mustChangePassword: user.must_change_password,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.projectId = user.projectId;
        token.mustChangePassword = user.mustChangePassword;
      }
      // Allow client-side session.update() to refresh mustChangePassword
      // immediately after a successful password change.
      if (trigger === 'update' && session?.mustChangePassword === false) {
        token.mustChangePassword = false;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
      session.user.projectId = token.projectId;
      session.user.mustChangePassword = token.mustChangePassword;
      return session;
    },
  },
};
