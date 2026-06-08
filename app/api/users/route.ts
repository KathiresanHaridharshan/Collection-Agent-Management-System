import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { listDocs, createDoc } from '@/lib/firestore-admin-helpers';
import { Role } from '@/lib/types';
import bcrypt from 'bcryptjs';
import { logAudit, getRequestMeta } from '@/lib/audit';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const [users, agents] = await Promise.all([
      listDocs('users'),
      listDocs('agents')
    ]);

    const populated = users.map((u: any) => {
      const agentProfile = agents.find((a: any) => a.userId === u.id) || null;
      return {
        ...u,
        agentProfile
      };
    });

    populated.sort((a: any, b: any) => (a.name || '').localeCompare(b.name || ''));

    return NextResponse.json({ success: true, data: populated });
  } catch (error: any) {
    console.error('GET /api/users Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const currentUserRole = (session.user as any).role as Role;
    if (currentUserRole !== Role.ADMINISTRATOR && currentUserRole !== Role.COLLECTION_MANAGER) {
      return NextResponse.json({ success: false, error: 'Forbidden. Admin role required.' }, { status: 403 });
    }

    const body = await request.json();
    const { name, email, password, role, isActive } = body;

    if (!name || !email || !password || !role) {
      return NextResponse.json({ success: false, error: 'Missing required parameters' }, { status: 400 });
    }

    // Check if email already registered
    const allUsers = await listDocs('users');
    const existingUser = allUsers.find((u: any) => u.email === email);
    if (existingUser) {
      return NextResponse.json({ success: false, error: 'Email already registered' }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const newUser = await createDoc('users', {
      name,
      email,
      passwordHash,
      role: role as Role,
      isActive: isActive !== undefined ? isActive : true,
    });

    const { ipAddress, userAgent } = getRequestMeta(request);

    // Audit Log
    await logAudit({
      userId: (session.user as any).id,
      action: 'CREATE_USER',
      module: 'USERS',
      recordId: newUser.id,
      newValue: {
        name,
        email,
        role,
        isActive: newUser.isActive,
      },
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: newUser }, { status: 201 });
  } catch (error: any) {
    console.error('POST /api/users Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
