import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  writeBatch, 
  query, 
  where,
  limit,
  orderBy,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import { db, auth } from './firebase';
import { Person, SearchHistory } from '../types';

const COLLECTION_RECORDS = 'records';
const DOC_CONFIG = 'config/main';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: any;
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const storageService = {
  // New Firebase methods
  getData: async (): Promise<Person[]> => {
    try {
      const configDoc = await getDoc(doc(db, DOC_CONFIG));
      if (!configDoc.exists()) return [];
      
      const activeDatasetId = configDoc.data().activeDatasetId;
      const q = query(
        collection(db, COLLECTION_RECORDS), 
        where('datasetId', '==', activeDatasetId),
        limit(1000) // Safety limit for client-side loading
      );
      
      const snapshot = await getDocs(q);
      return snapshot.docs.map(d => d.data() as Person);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, COLLECTION_RECORDS);
      return [];
    }
  },

  setData: async (data: Person[]) => {
    try {
      const datasetId = Date.now().toString();
      const batchSize = 500;
      
      // Upload records in batches
      for (let i = 0; i < data.length; i += batchSize) {
        const batch = writeBatch(db);
        const chunk = data.slice(i, i + batchSize);
        
        chunk.forEach(record => {
          const recordDoc = doc(collection(db, COLLECTION_RECORDS));
          batch.set(recordDoc, {
            ...record,
            datasetId,
            id: recordDoc.id // Overwrite record.id with firestore doc id or keep original
          });
        });
        
        await batch.commit();
      }

      // Update active dataset ID
      await setDoc(doc(db, DOC_CONFIG), {
        activeDatasetId: datasetId,
        lastUpdated: serverTimestamp()
      }, { merge: true });

    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, COLLECTION_RECORDS);
    }
  },

  // Metadata for stats
  getMetadata: async () => {
    try {
      const configDoc = await getDoc(doc(db, DOC_CONFIG));
      return configDoc.exists() ? configDoc.data() : null;
    } catch (error) {
       handleFirestoreError(error, OperationType.GET, DOC_CONFIG);
       return null;
    }
  },

  searchRecords: async (firstName: string, lastName: string): Promise<Person[]> => {
    try {
      const configDoc = await getDoc(doc(db, DOC_CONFIG));
      if (!configDoc.exists()) return [];
      const activeDatasetId = configDoc.data().activeDatasetId;

      let q = query(
        collection(db, COLLECTION_RECORDS),
        where('datasetId', '==', activeDatasetId)
      );

      if (firstName && lastName) {
        q = query(q, where('firstName', '==', firstName.trim()), where('lastName', '==', lastName.trim()));
      } else if (firstName) {
        q = query(q, where('firstName', '==', firstName.trim()));
      } else if (lastName) {
        q = query(q, where('lastName', '==', lastName.trim()));
      } else {
        return [];
      }

      const snapshot = await getDocs(q);
      return snapshot.docs.map(d => d.data() as Person);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, COLLECTION_RECORDS);
      return [];
    }
  },

  // Auth (Keep local for now as simplistic, or migrate to Firebase Auth)
  setAdminSession: (isActive: boolean) => {
    if (isActive) {
      sessionStorage.setItem('app_admin_session', 'true');
    } else {
      sessionStorage.removeItem('app_admin_session');
    }
  },

  isAdminAuthenticated: (): boolean => {
    return sessionStorage.getItem('app_admin_session') === 'true';
  },

  clearData: async () => {
    try {
      await setDoc(doc(db, DOC_CONFIG), {
        activeDatasetId: null,
        lastUpdated: serverTimestamp()
      }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, DOC_CONFIG);
    }
  }
};
