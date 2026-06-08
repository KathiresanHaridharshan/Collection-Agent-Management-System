import { Role } from './types';

type Permission = 'create' | 'read' | 'update' | 'delete' | 'verify' | 'all';

// Matrix: Resource -> Allowed Roles (and actions if needed, or simple resource mapping)
const permissionMatrix: Record<string, Partial<Record<Role, Permission[]>>> = {
  users: {
    ADMINISTRATOR: ['all'],
    AUDITOR: ['read'],
  },
  customers: {
    ADMINISTRATOR: ['all'],
    COLLECTION_MANAGER: ['create', 'read', 'update'],
    SUPERVISOR: ['read', 'update'],
    COLLECTION_AGENT: ['read'],
    AUDITOR: ['read'],
  },
  cases: {
    ADMINISTRATOR: ['all'],
    COLLECTION_MANAGER: ['create', 'read', 'update', 'delete'],
    SUPERVISOR: ['create', 'read', 'update'],
    COLLECTION_AGENT: ['read', 'update'], // Agent can update status / activity logs
    AUDITOR: ['read'],
  },
  agents: {
    ADMINISTRATOR: ['all'],
    COLLECTION_MANAGER: ['create', 'read', 'update'],
    SUPERVISOR: ['read', 'update'],
    AUDITOR: ['read'],
  },
  payments: {
    ADMINISTRATOR: ['all'],
    COLLECTION_MANAGER: ['create', 'read', 'update'],
    SUPERVISOR: ['read'],
    COLLECTION_AGENT: ['create', 'read'], // Agent records payment
    FINANCE_OFFICER: ['read', 'update', 'verify'], // Verify payment
    AUDITOR: ['read'],
  },
  promises: {
    ADMINISTRATOR: ['all'],
    COLLECTION_MANAGER: ['create', 'read', 'update'],
    SUPERVISOR: ['read', 'update'],
    COLLECTION_AGENT: ['create', 'read', 'update'],
    AUDITOR: ['read'],
  },
  routes: {
    ADMINISTRATOR: ['all'],
    COLLECTION_MANAGER: ['create', 'read', 'update', 'delete'],
    SUPERVISOR: ['create', 'read', 'update'],
    COLLECTION_AGENT: ['read', 'update'], // Agent starts/stops route
    AUDITOR: ['read'],
  },
  reports: {
    ADMINISTRATOR: ['all'],
    COLLECTION_MANAGER: ['read'],
    SUPERVISOR: ['read'],
    FINANCE_OFFICER: ['read'],
    AUDITOR: ['read'],
  },
  integrations: {
    ADMINISTRATOR: ['all'],
  },
  audit: {
    ADMINISTRATOR: ['all'],
    AUDITOR: ['read'],
  },
};

export function checkPermission(role: Role, resource: string, action: Permission): boolean {
  const resourcePermissions = permissionMatrix[resource];
  if (!resourcePermissions) return false;

  const roleActions = resourcePermissions[role];
  if (!roleActions) return false;

  return roleActions.includes('all') || roleActions.includes(action);
}
