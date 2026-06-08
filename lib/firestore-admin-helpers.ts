/**
 * Server-side Firestore helpers using the Firebase Admin SDK.
 * These bypass Firestore Security Rules and are safe to use from API routes and server actions.
 * DO NOT import these in client-side components.
 */
import { adminDb } from './firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';

// Recursive serialization to convert Firestore Timestamps to ISO strings for Next.js JSON responses.
export function serializeData(data: any): any {
  if (data === null || data === undefined) return data;

  if (data instanceof Timestamp) {
    return data.toDate().toISOString();
  }

  if (data instanceof Date) {
    return data.toISOString();
  }

  if (Array.isArray(data)) {
    return data.map((item) => serializeData(item));
  }

  if (typeof data === 'object') {
    if (typeof data.toDate === 'function') {
      return data.toDate().toISOString();
    }
    const serialized: any = {};
    for (const key in data) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        serialized[key] = serializeData(data[key]);
      }
    }
    return serialized;
  }

  return data;
}

export async function adminGetDocById(colName: string, id: string) {
  if (!id) return null;
  const snap = await adminDb.collection(colName).doc(id).get();
  if (!snap.exists) return null;
  return serializeData({ id: snap.id, ...snap.data() });
}

export async function adminSetDocById(colName: string, id: string, data: any) {
  const cleanData = { ...data };
  delete cleanData.id;
  const updateData = {
    ...cleanData,
    updatedAt: new Date(),
  };
  await adminDb.collection(colName).doc(id).set(updateData, { merge: true });
  return serializeData({ id, ...updateData });
}

export async function adminCreateDoc(colName: string, data: any, customId?: string) {
  const id = customId || adminDb.collection(colName).doc().id;
  const docData = {
    id,
    ...data,
    createdAt: data.createdAt || new Date(),
    updatedAt: new Date(),
  };
  await adminDb.collection(colName).doc(id).set(docData);
  return serializeData(docData);
}

export async function adminUpdateDocById(colName: string, id: string, data: any) {
  const cleanData = { ...data };
  delete cleanData.id;
  await adminDb.collection(colName).doc(id).update({
    ...cleanData,
    updatedAt: new Date(),
  });
}

export async function adminDeleteDocById(colName: string, id: string) {
  await adminDb.collection(colName).doc(id).delete();
}

export interface WhereFilter {
  field: string;
  op: FirebaseFirestore.WhereFilterOp;
  value: any;
}

export async function adminListDocs(
  colName: string,
  filters: WhereFilter[] = [],
  orderByField?: string,
  limitCount?: number
) {
  let q: FirebaseFirestore.Query = adminDb.collection(colName);

  for (const filter of filters) {
    q = q.where(filter.field, filter.op, filter.value);
  }

  if (orderByField) {
    q = q.orderBy(orderByField);
  }

  if (limitCount) {
    q = q.limit(limitCount);
  }

  const snap = await q.get();
  return snap.docs.map((d) => serializeData({ id: d.id, ...d.data() }));
}

// Short-name aliases for backward compatibility with existing API route imports
export {
  adminGetDocById as getDocById,
  adminSetDocById as setDocById,
  adminCreateDoc as createDoc,
  adminUpdateDocById as updateDocById,
  adminDeleteDocById as deleteDocById,
  adminListDocs as listDocs,
};
