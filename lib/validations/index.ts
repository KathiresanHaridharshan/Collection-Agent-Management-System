import { z } from 'zod';
import { Role, AgentStatus, RiskCategory, CaseStatus, Priority, ActivityType, PaymentMethod, PromiseStatus, RouteStatus } from '../types';

export const userCreateSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters.'),
  email: z.string().email('Invalid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  role: z.nativeEnum(Role),
  isActive: z.boolean().default(true),
});

export const userUpdateSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  role: z.nativeEnum(Role).optional(),
  isActive: z.boolean().optional(),
});

export const customerSchema = z.object({
  customerId: z.string().optional(),
  fullName: z.string().min(2, 'Full Name is required.'),
  nicPassport: z.string().min(8, 'Valid NIC or Passport is required.'),
  address: z.string().min(5, 'Address is required.'),
  contactNumbers: z.array(
    z.object({
      type: z.string(),
      number: z.string(),
    })
  ).min(1, 'At least one contact number is required.'),
  email: z.string().email('Invalid email address.').optional().nullable(),
  accountNumber: z.string().min(4, 'Account number is required.'),
  outstandingBalance: z.number().min(0, 'Outstanding balance must be non-negative.'),
  dueDate: z.string().or(z.date()),
  riskCategory: z.nativeEnum(RiskCategory),
});

export const caseCreateSchema = z.object({
  customerId: z.string(),
  assignedAgentId: z.string().optional().nullable(),
  priority: z.nativeEnum(Priority).default(Priority.MEDIUM),
  notes: z.string().optional(),
});

export const caseUpdateSchema = z.object({
  assignedAgentId: z.string().optional().nullable(),
  status: z.nativeEnum(CaseStatus).optional(),
  priority: z.nativeEnum(Priority).optional(),
  escalationReason: z.string().optional().nullable(),
});

export const activitySchema = z.object({
  caseId: z.string(),
  type: z.nativeEnum(ActivityType),
  outcome: z.string().min(1, 'Outcome is required.'),
  notes: z.string().optional(),
  callDuration: z.number().optional().nullable(),
  gpsLocation: z.object({ lat: z.number(), lng: z.number() }).optional().nullable(),
  images: z.array(z.string()).optional().nullable(),
  emailContent: z.string().optional().nullable(),
});

export const paymentSchema = z.object({
  caseId: z.string(),
  customerId: z.string(),
  amount: z.number().positive('Amount must be positive.'),
  paymentDate: z.string().or(z.date()),
  method: z.nativeEnum(PaymentMethod),
  receiptImageUrl: z.string().optional().nullable(),
});

export const ptpSchema = z.object({
  caseId: z.string(),
  customerId: z.string(),
  promisedAmount: z.number().positive('Promised amount must be positive.'),
  promisedDate: z.string().or(z.date()),
  customerRemarks: z.string().optional().nullable(),
});

export const routeCreateSchema = z.object({
  agentId: z.string(),
  date: z.string().or(z.date()),
  plannedStops: z.array(
    z.object({
      order: z.number(),
      customerName: z.string(),
      address: z.string(),
      lat: z.number(),
      lng: z.number(),
      status: z.string().default('PENDING'),
    })
  ),
});
