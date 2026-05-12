import { 
  collection, 
  doc, 
  getDocs, 
  addDoc, 
  setDoc,
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  Timestamp,
  serverTimestamp,
  onSnapshot
} from 'firebase/firestore';
import { db, auth } from '../lib/firebase';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface CalendarEvent {
  id?: string;
  title: string;
  description?: string;
  startTime: Date;
  endTime: Date;
  duration: number;
  priority: 'low' | 'medium' | 'high';
  category: string;
  userId: string;
  status: 'scheduled' | 'optimizing' | 'completed';
  createdAt?: Date;
  updatedAt?: Date;
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const EVENTS_PATH = (userId: string) => `users/${userId}/events`;

// Local Storage Helpers for Guest Mode
const getLocalEvents = (): CalendarEvent[] => {
  const data = localStorage.getItem('aura_guest_events');
  if (!data) return [];
  return JSON.parse(data).map((e: any) => ({
    ...e,
    startTime: new Date(e.startTime),
    endTime: new Date(e.endTime)
  }));
};

const setLocalEvents = (events: CalendarEvent[]) => {
  localStorage.setItem('aura_guest_events', JSON.stringify(events));
};

export const getEvents = async (userId: string) => {
  if (userId === 'guest-user') return getLocalEvents();
  
  const path = EVENTS_PATH(userId);
  try {
    const q = query(collection(db, path));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      startTime: (doc.data().startTime as Timestamp).toDate(),
      endTime: (doc.data().endTime as Timestamp).toDate(),
    } as CalendarEvent));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return [];
  }
};

export const subscribeToEvents = (userId: string, callback: (events: CalendarEvent[]) => void) => {
  if (userId === 'guest-user') {
    const interval = setInterval(() => callback(getLocalEvents()), 1000);
    callback(getLocalEvents());
    return () => clearInterval(interval);
  }

  const path = EVENTS_PATH(userId);
  const q = query(collection(db, path));
  
  return onSnapshot(q, (snapshot) => {
    const events = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      startTime: (doc.data().startTime as Timestamp).toDate(),
      endTime: (doc.data().endTime as Timestamp).toDate(),
    } as CalendarEvent));
    callback(events);
  }, (error) => {
    handleFirestoreError(error, OperationType.GET, path);
  });
};

export const addEvent = async (userId: string, event: Omit<CalendarEvent, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
  if (userId === 'guest-user') {
    const events = getLocalEvents();
    const newEvent = { 
      ...event, 
      id: Math.random().toString(36).substr(2, 9),
      userId,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    events.push(newEvent as CalendarEvent);
    setLocalEvents(events);
    return newEvent.id;
  }

  const path = EVENTS_PATH(userId);
  try {
    const docRef = await addDoc(collection(db, path), {
      ...event,
      userId,
      startTime: Timestamp.fromDate(event.startTime),
      endTime: Timestamp.fromDate(event.endTime),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    throw error;
  }
};

export const updateEvent = async (userId: string, eventId: string, updates: Partial<CalendarEvent>) => {
  if (userId === 'guest-user') {
    const events = getLocalEvents();
    const index = events.findIndex(e => e.id === eventId);
    if (index !== -1) {
      events[index] = { ...events[index], ...updates, updatedAt: new Date() };
      setLocalEvents(events);
    }
    return;
  }

  const path = `${EVENTS_PATH(userId)}/${eventId}`;
  try {
    const docRef = doc(db, path);
    const data: any = { ...updates, updatedAt: serverTimestamp() };
    if (updates.startTime) data.startTime = Timestamp.fromDate(updates.startTime);
    if (updates.endTime) data.endTime = Timestamp.fromDate(updates.endTime);
    
    await updateDoc(docRef, data);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
};

export const deleteEvent = async (userId: string, eventId: string) => {
  if (userId === 'guest-user') {
    const events = getLocalEvents();
    const filtered = events.filter(e => e.id !== eventId);
    setLocalEvents(filtered);
    return;
  }

  const path = `${EVENTS_PATH(userId)}/${eventId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
};
