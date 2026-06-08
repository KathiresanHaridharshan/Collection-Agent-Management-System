import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { listDocs, createDoc, getDocById } from '@/lib/firestore-admin-helpers';
import { checkPermission } from '@/lib/rbac';
import { logAudit, getRequestMeta } from '@/lib/audit';
import { activitySchema } from '@/lib/validations';

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const role = (session.user as any).role;
    if (!checkPermission(role, 'cases', 'read')) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const caseId = searchParams.get('caseId');
    const agentId = searchParams.get('agentId');

    const activities = await listDocs('activities');
    const agents = await listDocs('agents');
    const users = await listDocs('users');
    const cases = await listDocs('cases');
    const customers = await listDocs('customers');

    let filteredActivities = activities;

    if (caseId) {
      filteredActivities = filteredActivities.filter((act: any) => act.caseId === caseId);
    }

    if (agentId) {
      filteredActivities = filteredActivities.filter((act: any) => act.agentId === agentId);
    }

    const fullActivities = filteredActivities.map((act: any) => {
      const agent = agents.find((a: any) => a.id === act.agentId);
      const agentUser = agent ? users.find((u: any) => u.id === agent.userId) : null;
      const cCase = cases.find((c: any) => c.id === act.caseId);
      const customer = cCase ? customers.find((cust: any) => cust.id === cCase.customerId) : null;

      return {
        ...act,
        agent: agent ? {
          ...agent,
          user: agentUser ? {
            id: agentUser.id,
            name: agentUser.name,
            email: agentUser.email
          } : null
        } : null,
        case: cCase ? {
          ...cCase,
          customer
        } : null
      };
    });

    // Sort by activityDate desc
    fullActivities.sort((a: any, b: any) => (b.activityDate || '').localeCompare(a.activityDate || ''));

    return NextResponse.json({ success: true, data: fullActivities });

  } catch (error: any) {
    console.error('GET Activities Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const executorId = (session.user as any).id;
    const role = (session.user as any).role;
    if (!checkPermission(role, 'cases', 'update')) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const validation = activitySchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({
        success: false,
        error: 'Validation failed',
        details: validation.error.format(),
      }, { status: 400 });
    }

    const validatedData = validation.data;

    // Find agent profile for executor
    let agentId = (session.user as any).agentId;
    if (!agentId) {
      const agents = await listDocs('agents');
      const agentProfile = agents.find((a: any) => a.userId === executorId);
      agentId = agentProfile?.id;
    }

    if (!agentId) {
      return NextResponse.json({ success: false, error: 'User does not have an active Agent profile. Cannot log activity.' }, { status: 400 });
    }

    const activity = await createDoc('activities', {
      caseId: validatedData.caseId,
      agentId: agentId,
      type: validatedData.type,
      activityDate: new Date().toISOString(),
      outcome: validatedData.outcome,
      notes: validatedData.notes || '',
      callDuration: validatedData.callDuration || null,
      gpsLocation: validatedData.gpsLocation || null,
      images: validatedData.images || null,
      emailContent: validatedData.emailContent || null,
      deliveryStatus: 'Sent',
    });

    const cCase = await getDocById('cases', validatedData.caseId);
    const customer = cCase ? await getDocById('customers', cCase.customerId) : null;
    
    const fullActivity = {
      ...activity,
      case: cCase ? {
        ...cCase,
        customer
      } : null
    };

    // Write to AuditLog
    const { ipAddress, userAgent } = getRequestMeta(req);
    await logAudit({
      userId: executorId,
      action: `LOG_ACTIVITY_${validatedData.type}`,
      module: 'CASE',
      recordId: validatedData.caseId,
      newValue: fullActivity,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: fullActivity }, { status: 201 });

  } catch (error: any) {
    console.error('POST Activity Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
