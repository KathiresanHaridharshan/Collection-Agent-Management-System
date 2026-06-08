import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { createDoc, getDocById } from '@/lib/firestore-admin-helpers';
import { checkPermission } from '@/lib/rbac';
import { logAudit, getRequestMeta } from '@/lib/audit';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const executorId = (session.user as any).id;
    const role = (session.user as any).role;
    if (!checkPermission(role, 'customers', 'update')) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const { content } = await req.json();

    if (!content || typeof content !== 'string') {
      return NextResponse.json({ success: false, error: 'Note content is required' }, { status: 400 });
    }

    const note = await createDoc('notes', {
      customerId: id,
      content,
      authorId: executorId,
    });

    const author = await getDocById('users', executorId);
    const populatedNote = { ...note, author };

    // Write to AuditLog
    const { ipAddress, userAgent } = getRequestMeta(req);
    await logAudit({
      userId: executorId,
      action: 'ADD_CUSTOMER_NOTE',
      module: 'CUSTOMER',
      recordId: id,
      newValue: populatedNote,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: populatedNote }, { status: 201 });

  } catch (error: any) {
    console.error('Customer Note API Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
