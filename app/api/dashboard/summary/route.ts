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

    const role = (session.user as any).role as Role;
    const userId = (session.user as any).id as string;
    const agentId = (session.user as any).agentId as string | null;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayStartStr = todayStart.toISOString();

    const customers = await listDocs('customers');
    const payments = await listDocs('payments');
    const cases = await listDocs('cases');
    const agents = await listDocs('agents');
    const activities = await listDocs('activities');
    const promises = await listDocs('promises');
    const users = await listDocs('users');

    // ==========================================
    // ADMINISTRATOR / MANAGER SUMMARY
    // ==========================================
    if (role === Role.ADMINISTRATOR || role === Role.COLLECTION_MANAGER || role === Role.AUDITOR) {
      const totalOutstanding = customers.reduce((sum: number, c: any) => sum + Number(c.outstandingBalance || 0), 0);
      
      const totalCollectedToday = payments
        .filter((p: any) => p.isVerified && p.paymentDate >= todayStartStr)
        .reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);

      const activeCasesCount = cases.filter((c: any) => 
        ['NEW', 'ASSIGNED', 'IN_PROGRESS', 'FOLLOW_UP_REQUIRED', 'PROMISE_TO_PAY', 'PARTIAL_PAYMENT_RECEIVED', 'ESCALATED'].includes(c.status)
      ).length;

      const closedCasesCount = cases.filter((c: any) => 
        ['FULLY_PAID', 'CLOSED'].includes(c.status)
      ).length;

      const activeAgentsCount = agents.filter((a: any) => a.status === 'ACTIVE').length;

      // Collection trend (last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const thirtyDaysAgoStr = thirtyDaysAgo.toISOString();

      const thirtyDaysPayments = payments.filter((p: any) => p.isVerified && p.paymentDate >= thirtyDaysAgoStr);
      const trendMap: Record<string, number> = {};
      thirtyDaysPayments.forEach((p: any) => {
        const dateStr = p.paymentDate.split('T')[0];
        trendMap[dateStr] = (trendMap[dateStr] || 0) + Number(p.amount);
      });
      const collectionTrend = Object.keys(trendMap)
        .map(date => ({ date, amount: trendMap[date] }))
        .sort((a, b) => a.date.localeCompare(b.date));

      // Top Performing Agents
      const verifiedPayments = payments.filter((p: any) => p.isVerified);
      const agentPerformanceMap: Record<string, number> = {};
      verifiedPayments.forEach((p: any) => {
        const agId = p.agentId || 'Direct/Online';
        agentPerformanceMap[agId] = (agentPerformanceMap[agId] || 0) + Number(p.amount);
      });
      const sortedAgentPerf = Object.keys(agentPerformanceMap)
        .map(id => ({ agentId: id, amount: agentPerformanceMap[id] }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 10);

      const topAgents = await Promise.all(
        sortedAgentPerf.map(async (ap) => {
          if (ap.agentId === 'Direct/Online') {
            return { name: 'Direct/Online', amount: ap.amount };
          }
          const agent = agents.find((a: any) => a.id === ap.agentId);
          const u = agent ? users.find((usr: any) => usr.id === agent.userId) : null;
          return {
            name: u?.name || 'Unknown Agent',
            amount: ap.amount
          };
        })
      );

      // Case Status Distribution
      const statusMap: Record<string, number> = {};
      cases.forEach((c: any) => {
        statusMap[c.status] = (statusMap[c.status] || 0) + 1;
      });
      const statusDistribution = Object.keys(statusMap).map(status => ({
        status,
        count: statusMap[status]
      }));

      // Payment Method Breakdown
      const methodMap: Record<string, number> = {};
      verifiedPayments.forEach((p: any) => {
        methodMap[p.method] = (methodMap[p.method] || 0) + Number(p.amount);
      });
      const paymentMethods = Object.keys(methodMap).map(method => ({
        method,
        amount: methodMap[method]
      }));

      // Recent Payments
      const recentPayments = payments
        .sort((a: any, b: any) => b.paymentDate.localeCompare(a.paymentDate))
        .slice(0, 10)
        .map((p: any) => {
          const customer = customers.find((c: any) => c.id === p.customerId);
          const agent = agents.find((a: any) => a.id === p.agentId);
          const agentUser = agent ? users.find((usr: any) => usr.id === agent.userId) : null;
          return {
            ...p,
            customer,
            agent: agent ? { ...agent, user: agentUser } : null
          };
        });

      // Escalated cases
      const escalatedCases = cases
        .filter((c: any) => c.status === 'ESCALATED')
        .slice(0, 10)
        .map((c: any) => {
          const customer = customers.find((cust: any) => cust.id === c.customerId);
          const agent = agents.find((a: any) => a.id === c.assignedAgentId);
          const agentUser = agent ? users.find((usr: any) => usr.id === agent.userId) : null;
          return {
            ...c,
            customer,
            assignedAgent: agent ? { ...agent, user: agentUser } : null
          };
        });

      return NextResponse.json({
        success: true,
        data: {
          stats: {
            totalOutstanding,
            totalCollectedToday,
            activeCases: activeCasesCount,
            closedCases: closedCasesCount,
            collectionRate: totalOutstanding > 0 ? (totalCollectedToday / totalOutstanding) * 100 : 0,
            activeAgents: activeAgentsCount,
          },
          collectionTrend,
          topAgents,
          statusDistribution,
          paymentMethods,
          recentPayments,
          escalatedCases,
        },
      });
    }

    // ==========================================
    // SUPERVISOR SUMMARY
    // ==========================================
    if (role === Role.SUPERVISOR) {
      const supervisorAgent = agents.find((a: any) => a.userId === userId);
      const teamAgents = supervisorAgent
        ? agents.filter((a: any) => a.supervisorId === supervisorAgent.id)
        : [];
      const teamAgentIds = teamAgents.map((a: any) => a.id);

      const teamCases = cases.filter((c: any) => teamAgentIds.includes(c.assignedAgentId)).length;

      const teamCollected = payments
        .filter((p: any) => p.isVerified && teamAgentIds.includes(p.agentId))
        .reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);

      const pendingFollowUps = activities.filter((act: any) => 
        teamAgentIds.includes(act.agentId) && act.activityDate >= todayStartStr
      ).length;

      const agentWorkloads = teamAgents.map((a: any) => {
        const u = users.find((usr: any) => usr.id === a.userId);
        const assigned = cases.filter((c: any) => c.assignedAgentId === a.id).length;
        const closed = cases.filter((c: any) => c.assignedAgentId === a.id && ['CLOSED', 'FULLY_PAID'].includes(c.status)).length;
        const collected = payments
          .filter((p: any) => p.agentId === a.id && p.isVerified)
          .reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);

        return {
          name: u?.name || 'Unknown Agent',
          assigned,
          closed,
          collected
        };
      });

      // Overdue Promises
      const overduePromises = promises
        .filter((ptp: any) => 
          teamAgentIds.includes(ptp.agentId) && 
          ptp.promisedDate < todayStartStr && 
          ptp.followUpStatus === 'PENDING'
        )
        .map((ptp: any) => {
          const customer = customers.find((c: any) => c.id === ptp.customerId);
          const agent = agents.find((a: any) => a.id === ptp.agentId);
          const agentUser = agent ? users.find((usr: any) => usr.id === agent.userId) : null;
          return {
            ...ptp,
            customer,
            agent: agent ? { ...agent, user: agentUser } : null
          };
        });

      return NextResponse.json({
        success: true,
        data: {
          stats: {
            teamCases,
            teamCollected,
            pendingFollowUps,
          },
          agentWorkloads,
          overduePromises,
        },
      });
    }

    // ==========================================
    // AGENT SUMMARY
    // ==========================================
    if (role === Role.COLLECTION_AGENT) {
      if (!agentId) {
        return NextResponse.json({ success: false, error: 'Agent profile missing' }, { status: 404 });
      }

      const assignedCasesCount = cases.filter((c: any) => c.assignedAgentId === agentId).length;

      const visitsToday = activities.filter((act: any) => 
        act.agentId === agentId && 
        act.type === 'FIELD_VISIT' && 
        act.activityDate >= todayStartStr
      ).length;

      const callsToday = activities.filter((act: any) => 
        act.agentId === agentId && 
        act.type === 'PHONE_CALL' && 
        act.activityDate >= todayStartStr
      ).length;

      const collectedToday = payments
        .filter((p: any) => p.agentId === agentId && p.paymentDate >= todayStartStr)
        .reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);

      // Cases List
      const casesList = cases
        .filter((c: any) => c.assignedAgentId === agentId)
        .map((c: any) => ({
          ...c,
          customer: customers.find((cust: any) => cust.id === c.customerId)
        }));

      // Upcoming PTP
      const upcomingPromises = promises
        .filter((ptp: any) => 
          ptp.agentId === agentId && 
          ptp.promisedDate >= todayStartStr && 
          ptp.followUpStatus === 'PENDING'
        )
        .map((ptp: any) => ({
          ...ptp,
          customer: customers.find((c: any) => c.id === ptp.customerId)
        }))
        .sort((a: any, b: any) => a.promisedDate.localeCompare(b.promisedDate))
        .slice(0, 10);

      return NextResponse.json({
        success: true,
        data: {
          stats: {
            assignedCases: assignedCasesCount,
            visitsToday,
            callsToday,
            collectedToday,
          },
          casesList,
          upcomingPromises,
        },
      });
    }

    // ==========================================
    // FINANCE OFFICER SUMMARY
    // ==========================================
    if (role === Role.FINANCE_OFFICER) {
      const unverifiedPayments = payments.filter((p: any) => !p.isVerified);
      const unverifiedCount = unverifiedPayments.length;

      const unverifiedQueue = unverifiedPayments
        .map((p: any) => {
          const customer = customers.find((c: any) => c.id === p.customerId);
          const agent = agents.find((a: any) => a.id === p.agentId);
          const agentUser = agent ? users.find((usr: any) => usr.id === agent.userId) : null;
          return {
            ...p,
            customer,
            agent: agent ? { ...agent, user: agentUser } : null
          };
        })
        .sort((a: any, b: any) => a.paymentDate.localeCompare(b.paymentDate));

      const verifiedToday = payments
        .filter((p: any) => p.isVerified && p.verifiedAt >= todayStartStr)
        .reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);

      return NextResponse.json({
        success: true,
        data: {
          stats: {
            unverifiedCount,
            verifiedToday,
          },
          unverifiedQueue,
        },
      });
    }

    return NextResponse.json({ success: false, error: 'Unsupported Role' }, { status: 400 });

  } catch (error: any) {
    console.error('Dashboard Summary API Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
