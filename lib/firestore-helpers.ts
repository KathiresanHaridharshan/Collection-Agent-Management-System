import { db } from './firebase';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  Timestamp,
  runTransaction
} from 'firebase/firestore';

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
    // Check if it has toDate method (sometimes custom serialized object from web sdk)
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

export async function getDocById(colName: string, id: string) {
  if (!id) return null;
  const docRef = doc(db, colName, id);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  return serializeData({ id: snap.id, ...snap.data() });
}

export async function setDocById(colName: string, id: string, data: any) {
  const docRef = doc(db, colName, id);
  const cleanData = { ...data };
  delete cleanData.id;
  await setDoc(docRef, {
    ...cleanData,
    updatedAt: new Date()
  }, { merge: true });
  return serializeData({ id, ...cleanData });
}

export async function createDoc(colName: string, data: any, customId?: string) {
  const id = customId || doc(collection(db, colName)).id;
  const docRef = doc(db, colName, id);
  const docData = {
    id,
    ...data,
    createdAt: data.createdAt || new Date(),
    updatedAt: new Date()
  };
  await setDoc(docRef, docData);
  return serializeData(docData);
}

export async function updateDocById(colName: string, id: string, data: any) {
  const docRef = doc(db, colName, id);
  const cleanData = { ...data };
  delete cleanData.id;
  await updateDoc(docRef, {
    ...cleanData,
    updatedAt: new Date()
  });
}

export async function deleteDocById(colName: string, id: string) {
  const docRef = doc(db, colName, id);
  await deleteDoc(docRef);
}

export async function listDocs(colName: string, queryConstraints: any[] = []) {
  const colRef = collection(db, colName);
  const q = query(colRef, ...queryConstraints);
  const snap = await getDocs(q);
  return snap.docs.map((doc) => serializeData({ id: doc.id, ...doc.data() }));
}

export { runTransaction };
