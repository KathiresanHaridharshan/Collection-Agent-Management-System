import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDocById, setDocById, createDoc } from '@/lib/firestore-admin-helpers';
import { Role, PromiseStatus } from '@/lib/types';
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

    const { id } = await params;
    const body = await request.json();
    const { followUpStatus, customerRemarks } = body;

    if (!followUpStatus) {
      return NextResponse.json({ success: false, error: 'Missing status field' }, { status: 400 });
    }

    const oldPromise = await getDocById('promises', id);
    if (!oldPromise) {
      return NextResponse.json({ success: false, error: 'Promise record not found' }, { status: 404 });
    }

    const ptpData = {
      followUpStatus: followUpStatus as PromiseStatus,
      customerRemarks: customerRemarks !== undefined ? customerRemarks : oldPromise.customerRemarks,
    };

    // Update promise
    await setDocById('promises', id, ptpData);
    const updatedPromise = { ...oldPromise, ...ptpData };

    // Log activity on the case
    await createDoc('activities', {
      caseId: oldPromise.caseId,
      agentId: oldPromise.agentId,
      type: 'PHONE_CALL',
      activityDate: new Date().toISOString(),
      outcome: `Promise to Pay status updated to ${followUpStatus}`,
      notes: `Promise status adjusted from ${oldPromise.followUpStatus} to ${followUpStatus}. Remarks: ${customerRemarks || 'None'}`,
    });

    const { ipAddress, userAgent } = getRequestMeta(request);

    // Audit Log
    await logAudit({
      userId: (session.user as any).id,
      action: 'UPDATE_PROMISE_TO_PAY',
      module: 'PROMISES',
      recordId: id,
      oldValue: oldPromise,
      newValue: updatedPromise,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: updatedPromise });
  } catch (error: any) {
    console.error('PUT /api/promises/[id] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
