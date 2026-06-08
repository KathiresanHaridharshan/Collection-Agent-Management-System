import { adminCreateDoc as createDoc } from './firestore-admin-helpers';

interface AuditParams {
  userId?: string | null;
  action: string;
  module: string;
  recordId?: string | null;
  oldValue?: any;
  newValue?: any;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function logAudit({
  userId,
  action,
  module,
  recordId,
  oldValue,
  newValue,
  ipAddress,
  userAgent,
}: AuditParams) {
  try {
    return await createDoc('auditLogs', {
      userId: userId || null,
      action,
      module,
      recordId: recordId || null,
      oldValue: oldValue ? JSON.parse(JSON.stringify(oldValue)) : null,
      newValue: newValue ? JSON.parse(JSON.stringify(newValue)) : null,
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
      timestamp: new Date(),
    });
  } catch (error) {
    console.error('Failed to write audit log:', error);
  }
}

// Utility to parse request info for auditing
export function getRequestMeta(req: Request) {
  const userAgent = req.headers.get('user-agent') || 'Unknown';
  // Check headers for proxy IP
  const ipAddress =
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    req.headers.get('x-real-ip') ||
    '127.0.0.1';

  return { userAgent, ipAddress };
}
