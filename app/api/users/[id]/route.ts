import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDocById, updateDocById } from '@/lib/firestore-admin-helpers';
import { Role } from '@/lib/types';
import bcrypt from 'bcryptjs';
import { logAudit, getRequestMeta } from '@/lib/audit';

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const currentUserRole = (session.user as any).role as Role;
    if (currentUserRole !== Role.ADMINISTRATOR && currentUserRole !== Role.COLLECTION_MANAGER) {
      return NextResponse.json({ success: false, error: 'Forbidden. Admin privileges required.' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const { name, email, role, isActive, password } = body;

    const oldUser = await getDocById('users', id);

    if (!oldUser) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) updateData.email = email;
    if (role !== undefined) updateData.role = role as Role;
    if (isActive !== undefined) updateData.isActive = isActive;
    if (password) {
      updateData.passwordHash = await bcrypt.hash(password, 10);
    }

    await updateDocById('users', id, updateData);
    const updatedUser = await getDocById('users', id);

    const { ipAddress, userAgent } = getRequestMeta(request);

    // Audit Log
    await logAudit({
      userId: (session.user as any).id,
      action: 'UPDATE_USER',
      module: 'USERS',
      recordId: id,
      oldValue: oldUser,
      newValue: {
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        isActive: updatedUser.isActive,
        passwordReset: !!password,
      },
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: updatedUser });
  } catch (error: any) {
    console.error('PUT /api/users/[id] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
