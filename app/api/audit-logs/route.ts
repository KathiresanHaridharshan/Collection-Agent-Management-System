import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { listDocs } from '@/lib/firestore-admin-helpers';
import { Role } from '@/lib/types';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const currentUserRole = (session.user as any).role as Role;
    if (currentUserRole !== Role.ADMINISTRATOR && currentUserRole !== Role.COLLECTION_MANAGER) {
      return NextResponse.json({ success: false, error: 'Forbidden. Admin credentials required.' }, { status: 403 });
    }

    const [logs, users] = await Promise.all([
      listDocs('auditLogs'),
      listDocs('users')
    ]);

    const populated = logs.map((log: any) => {
      const user = log.userId ? users.find((u: any) => u.id === log.userId) : null;
      return {
        ...log,
        user: user ? { name: user.name, email: user.email } : null
      };
    });

    // Sort by timestamp desc
    populated.sort((a: any, b: any) => {
      const timeA = a.timestamp || '';
      const timeB = b.timestamp || '';
      return timeB.localeCompare(timeA);
    });

    const sliced = populated.slice(0, 100);

    return NextResponse.json({ success: true, data: sliced });
  } catch (error: any) {
    console.error('GET /api/audit-logs Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
