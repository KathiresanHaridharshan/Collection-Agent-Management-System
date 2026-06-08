import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { adminDb } from '@/lib/firebase-admin';
import { Role, CaseStatus } from '@/lib/types';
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
    if (
      currentUserRole !== Role.SUPERVISOR &&
      currentUserRole !== Role.FINANCE_OFFICER &&
      currentUserRole !== Role.COLLECTION_MANAGER &&
      currentUserRole !== Role.ADMINISTRATOR
    ) {
      return NextResponse.json({ success: false, error: 'Forbidden. Verification permissions required.' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const { action, remarks } = body; // action: 'verify' | 'reject'

    if (!action || (action !== 'verify' && action !== 'reject')) {
      return NextResponse.json({ success: false, error: 'Invalid verification action' }, { status: 400 });
    }

    // Retrieve payment first outside transaction to get basic metadata
    const paymentRef = adminDb.collection('payments').doc(id);
    const paymentSnap = await paymentRef.get();
    if (!paymentSnap.exists) {
      return NextResponse.json({ success: false, error: 'Payment record not found' }, { status: 404 });
    }
    const payment = { id: paymentSnap.id, ...paymentSnap.data() } as any;

    if (payment.isVerified && action === 'verify') {
      return NextResponse.json({ success: false, error: 'Payment is already verified' }, { status: 400 });
    }

    const { ipAddress, userAgent } = getRequestMeta(request);

    if (action === 'verify') {
      let updatedPaymentData: any = null;

      await adminDb.runTransaction(async (transaction) => {
        // 1. Get payment
        const paySnap = await transaction.get(paymentRef);
        if (!paySnap.exists) throw new Error('Payment not found');

        // 2. Get customer
        const customerRef = adminDb.collection('customers').doc(payment.customerId);
        const customerSnap = await transaction.get(customerRef);
        if (!customerSnap.exists) throw new Error('Customer profile not found');
        const customer = customerSnap.data() as any;

        // 3. Get case
        const caseRef = adminDb.collection('cases').doc(payment.caseId);
        const caseSnap = await transaction.get(caseRef);
        if (!caseSnap.exists) throw new Error('Case profile not found');

        const currentBalance = Number(customer.outstandingBalance || 0);
        const paymentAmount = Number(payment.amount || 0);
        const newBalance = Math.max(0, currentBalance - paymentAmount);

        // 4. Update payment
        const vAt = new Date().toISOString();
        updatedPaymentData = {
          ...payment,
          isVerified: true,
          verifiedById: (session.user as any).id,
          verifiedAt: vAt,
          acknowledgementSent: true,
          updatedAt: vAt,
        };
        transaction.set(paymentRef, updatedPaymentData);

        // 5. Update customer balance
        transaction.update(customerRef, {
          outstandingBalance: newBalance,
          updatedAt: new Date().toISOString(),
        });

        // 6. Update case status
        const newStatus = newBalance <= 0 ? CaseStatus.FULLY_PAID : CaseStatus.PARTIAL_PAYMENT_RECEIVED;
        transaction.update(caseRef, {
          status: newStatus,
          closedAt: newStatus === CaseStatus.FULLY_PAID ? new Date().toISOString() : null,
          updatedAt: new Date().toISOString(),
        });

        // 7. Log activity
        const activityId = adminDb.collection('activities').doc().id;
        const activityRef = adminDb.collection('activities').doc(activityId);
        transaction.set(activityRef, {
          id: activityId,
          caseId: payment.caseId,
          agentId: payment.agentId || (session.user as any).id,
          type: 'EMAIL',
          activityDate: new Date().toISOString(),
          outcome: 'Payment Verified & Approved',
          notes: `Supervisor/Finance verified receipt ${payment.receiptNumber}. Customer outstanding balance updated from LKR ${currentBalance.toFixed(2)} to LKR ${newBalance.toFixed(2)}. Case status set to ${newStatus}. ${remarks || ''}`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      });

      // Write audit log
      await logAudit({
        userId: (session.user as any).id,
        action: 'VERIFY_PAYMENT',
        module: 'PAYMENTS',
        recordId: id,
        oldValue: payment,
        newValue: updatedPaymentData,
        ipAddress,
        userAgent,
      });

      return NextResponse.json({ success: true, data: updatedPaymentData });
    } else {
      // REJECT action: Delete payment doc and log rejection
      await adminDb.runTransaction(async (transaction) => {
        // 1. Get payment
        const paySnap = await transaction.get(paymentRef);
        if (!paySnap.exists) throw new Error('Payment not found');

        // 2. Delete payment
        transaction.delete(paymentRef);

        // 3. Log rejection activity
        const activityId = adminDb.collection('activities').doc().id;
        const activityRef = adminDb.collection('activities').doc(activityId);
        transaction.set(activityRef, {
          id: activityId,
          caseId: payment.caseId,
          agentId: payment.agentId || (session.user as any).id,
          type: 'SMS',
          activityDate: new Date().toISOString(),
          outcome: 'Payment Receipt Rejected',
          notes: `Payment receipt ${payment.receiptNumber} for LKR ${Number(payment.amount).toFixed(2)} was REJECTED by supervisor/finance. Reason: ${remarks || 'Incorrect details/image link'}. Receipt deleted. Please re-submit.`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      });

      // Write audit log
      await logAudit({
        userId: (session.user as any).id,
        action: 'REJECT_PAYMENT',
        module: 'PAYMENTS',
        recordId: id,
        oldValue: payment,
        newValue: { status: 'DELETED_REJECTED', reason: remarks },
        ipAddress,
        userAgent,
      });

      return NextResponse.json({ success: true, message: 'Payment rejected and removed from reconciliation queue.' });
    }
  } catch (error: any) {
    console.error('Reconciliation Verification Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
