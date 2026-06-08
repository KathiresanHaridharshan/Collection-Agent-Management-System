import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { listDocs, createDoc } from '@/lib/firestore-admin-helpers';
import { Role, PaymentMethod } from '@/lib/types';
import { logAudit, getRequestMeta } from '@/lib/audit';

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || ''; // 'verified', 'unverified'
    const agentId = searchParams.get('agentId') || '';

    const payments = await listDocs('payments');
    const customers = await listDocs('customers');
    const cases = await listDocs('cases');
    const agents = await listDocs('agents');
    const users = await listDocs('users');

    let filteredPayments = payments.map((p: any) => {
      const customer = customers.find((c: any) => c.id === p.customerId);
      const cCase = cases.find((c: any) => c.id === p.caseId);
      const agent = agents.find((a: any) => a.id === p.agentId);
      const agentUser = agent ? users.find((u: any) => u.id === agent.userId) : null;
      const verifier = p.verifiedById ? users.find((u: any) => u.id === p.verifiedById) : null;

      return {
        ...p,
        customer,
        case: cCase,
        agent: agent ? {
          ...agent,
          user: agentUser ? { name: agentUser.name } : null
        } : null,
        verifiedBy: verifier ? { name: verifier.name } : null
      };
    });

    // Apply filters
    if (status === 'verified') {
      filteredPayments = filteredPayments.filter((p: any) => p.isVerified === true);
    } else if (status === 'unverified') {
      filteredPayments = filteredPayments.filter((p: any) => p.isVerified === false);
    }

    if (agentId) {
      filteredPayments = filteredPayments.filter((p: any) => p.agentId === agentId);
    }

    if (search) {
      const sLower = search.toLowerCase();
      filteredPayments = filteredPayments.filter((p: any) => 
        (p.receiptNumber && p.receiptNumber.toLowerCase().includes(sLower)) ||
        (p.customer && p.customer.fullName && p.customer.fullName.toLowerCase().includes(sLower)) ||
        (p.agent && p.agent.user && p.agent.user.name && p.agent.user.name.toLowerCase().includes(sLower))
      );
    }

    // Sort by paymentDate desc
    filteredPayments.sort((a: any, b: any) => (b.paymentDate || '').localeCompare(a.paymentDate || ''));

    return NextResponse.json({ success: true, data: filteredPayments });
  } catch (error: any) {
    console.error('GET /api/payments Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { caseId, customerId, amount, paymentDate, method, receiptImageUrl } = body;

    if (!caseId || !customerId || !amount || !paymentDate || !method) {
      return NextResponse.json({ success: false, error: 'Missing required fields' }, { status: 400 });
    }

    const userRole = (session.user as any).role as Role;
    const userAgentId = (session.user as any).agentId as string | null;

    // Generate unique receipt number
    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
    const receiptNumber = `REC-${randomSuffix}`;

    const agentId = userRole === Role.COLLECTION_AGENT ? userAgentId : (body.agentId || null);

    // 1. Create the payment doc in Firestore
    const newPayment = await createDoc('payments', {
      receiptNumber,
      caseId,
      customerId,
      agentId,
      amount: Number(amount),
      paymentDate: new Date(paymentDate).toISOString(),
      method: method as PaymentMethod,
      receiptImageUrl: receiptImageUrl || null,
      isVerified: false,
      verifiedById: null,
      verifiedAt: null,
      acknowledgementSent: false,
    });

    // 2. Create the activity record for case logging
    await createDoc('activities', {
      caseId,
      agentId: agentId || 'direct-system-post',
      type: 'FIELD_VISIT',
      activityDate: new Date().toISOString(),
      outcome: `Payment collected: ${receiptNumber}`,
      notes: `Collected LKR ${amount} via ${method.replace('_', ' ')}. Receipt uploaded. Verification pending.`,
    });

    const { ipAddress, userAgent } = getRequestMeta(request);

    // Write audit log
    await logAudit({
      userId: (session.user as any).id,
      action: 'COLLECT_PAYMENT',
      module: 'PAYMENTS',
      recordId: newPayment.id,
      newValue: newPayment,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: newPayment }, { status: 201 });
  } catch (error: any) {
    console.error('POST /api/payments Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
