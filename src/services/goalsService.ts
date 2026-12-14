import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebaseConfig';
import { assertAuthorizedUser } from './firestoreService';

export interface SavingsGoal {
  id?: string;
  userId: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  monthlyContribution: number;
  currency: string;
  priceSource: 'user' | 'reference';
  targetDate?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CreateGoalInput {
  userId: string;
  name: string;
  targetAmount: number;
  savedAmount?: number;
  monthlyContribution?: number;
  currency?: string;
  priceSource?: 'user' | 'reference';
  targetDate?: string;
}

export async function createGoal(input: CreateGoalInput): Promise<string> {
  const authorizedUid = assertAuthorizedUser(input.userId);
  const ref = await addDoc(collection(db, 'goals'), {
    userId: authorizedUid,
    name: input.name.trim(),
    targetAmount: input.targetAmount,
    savedAmount: input.savedAmount ?? 0,
    monthlyContribution: input.monthlyContribution ?? 0,
    currency: input.currency ?? 'MXN',
    priceSource: input.priceSource ?? 'user',
    targetDate: input.targetDate,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getUserGoals(userId: string): Promise<SavingsGoal[]> {
  const authorizedUid = assertAuthorizedUser(userId);
  const q = query(
    collection(db, 'goals'),
    where('userId', '==', authorizedUid),
    orderBy('createdAt', 'desc')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs
    .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }) as SavingsGoal)
    .filter((goal) => goal.userId === authorizedUid);
}

export async function updateGoal(
  goalId: string,
  userId: string,
  updates: Partial<
    Pick<SavingsGoal, 'name' | 'targetAmount' | 'monthlyContribution' | 'targetDate'>
  >
): Promise<void> {
  assertAuthorizedUser(userId);
  await updateDoc(doc(db, 'goals', goalId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function addToGoal(goalId: string, userId: string, amount: number): Promise<void> {
  assertAuthorizedUser(userId);
  await updateDoc(doc(db, 'goals', goalId), {
    savedAmount: increment(amount),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteGoal(goalId: string, userId: string): Promise<void> {
  assertAuthorizedUser(userId);
  await deleteDoc(doc(db, 'goals', goalId));
}
