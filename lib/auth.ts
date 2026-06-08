import { AuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { listDocs, setDocById, createDoc } from './firestore-helpers';
import { where } from 'firebase/firestore';
import * as bcrypt from 'bcryptjs';
import { Role } from './types';

export const authOptions: AuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'text' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Please enter both email and password.');
        }

        const usersList = await listDocs('users', [where('email', '==', credentials.email)]);
        const user = usersList.length > 0 ? usersList[0] : null;

        if (!user) {
          // Log failed login attempt
          await createDoc('auditLogs', {
            action: 'FAILED_LOGIN',
            module: 'AUTH',
            recordId: credentials.email,
            newValue: { error: 'User not found' },
          });
          throw new Error('No user found with this email.');
        }

        if (!user.isActive) {
          throw new Error('This account has been deactivated.');
        }

        const isValid = bcrypt.compareSync(credentials.password, user.passwordHash);

        if (!isValid) {
          // Log failed login attempt
          await createDoc('auditLogs', {
            userId: user.id,
            action: 'FAILED_LOGIN',
            module: 'AUTH',
            newValue: { error: 'Incorrect password' },
          });
          throw new Error('Incorrect password.');
        }

        // Get agent profile
        const agentsList = await listDocs('agents', [where('userId', '==', user.id)]);
        const agentProfile = agentsList.length > 0 ? agentsList[0] : null;

        // Update lastLoginAt
        await setDocById('users', user.id, {
          lastLoginAt: new Date()
        });

        // Log successful login
        await createDoc('auditLogs', {
          userId: user.id,
          action: 'USER_LOGIN',
          module: 'AUTH',
        });

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          agentId: agentProfile?.id || null,
        };
      },
    }),
  ],
  session: {
    strategy: 'jwt',
    maxAge: 8 * 60 * 60, // 8 hours session expiry
  },
  jwt: {
    maxAge: 8 * 60 * 60,
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
        token.agentId = (user as any).agentId;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role as Role;
        (session.user as any).agentId = token.agentId;
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
  },
  secret: process.env.NEXTAUTH_SECRET,
};
