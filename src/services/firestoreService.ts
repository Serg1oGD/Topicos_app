import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  Timestamp,
} from 'firebase/firestore';
import { db } from './firebaseConfig';

// Modelo de datos para las transacciones
export interface Transaction {
  id?: string;
  userId: string;
  title: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  date: string; // ISO String o formato Legible
  createdAt?: Timestamp;
}

// Modelo para presupuestos opcionales por categoría
export interface Budget {
  id?: string;
  userId: string;
  category: string;
  limitAmount: number;
  spentAmount: number;
}

// ==========================================
// 1. TRANSACCIONES (Gastos e Ingresos)
// ==========================================

/**
 * Registra un nuevo gasto o ingreso en Firestore
 */
export async function addTransaction(transaction: Omit<Transaction, 'id' | 'createdAt'>) {
  try {
    const docRef = await addDoc(collection(db, 'transactions'), {
      ...transaction,
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.error('Error al agregar transacción en Firestore:', error);
    throw error;
  }
}

/**
 * Obtiene el historial de transacciones de un usuario específico
 */
export async function getUserTransactions(userId: string, maxItems = 50): Promise<Transaction[]> {
  try {
    const q = query(
      collection(db, 'transactions'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(maxItems)
    );
    
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Transaction[];
  } catch (error) {
    console.error('Error al obtener transacciones:', error);
    throw error;
  }
}
// ==========================================
// 2. RESUMEN Y BALANCE GENERAL
// ==========================================

/**
 * Calcula el balance total, ingresos totales y gastos totales del usuario
 */
export async function getUserFinancialSummary(userId: string) {
  try {
    const transactions = await getUserTransactions(userId, 100);
    
    let totalIncome = 0;
    let totalExpense = 0;

    transactions.forEach((tx) => {
      if (tx.type === 'income') {
        totalIncome += tx.amount;
      } else if (tx.type === 'expense') {
        totalExpense += tx.amount;
      }
    });

    const balance = totalIncome - totalExpense;

    return {
      balance,
      totalIncome,
      totalExpense,
      recentTransactions: transactions.slice(0, 5), // Devuelve las 5 más recientes
    };
  } catch (error) {
    console.error('Error al calcular resumen financiero:', error);
    throw error;
  }
}

// Eliminar Tracciones
export async function deleteTransaction(transactionId: string): Promise<void> {
  try{
    const docRef = doc(db, 'transactions', transactionId);
    await deleteDoc(docRef);
  }catch (error) {
    console.error('Error al eliminar la transacción: ', error);
    throw error;
  }
}

export async function setCategoryBudget(userId: string, category: string, limit: number): Promise<void> {
  const q = query(
    collection(db, 'budgets'),
    where('userId', '==', userId),
    where('category', '==', category)
  );
  const snapshot = await getDocs(q);

  if (!snapshot.empty) {
    const docId = snapshot.docs[0].id;
    await updateDoc(doc(db, 'budgets', docId), { limit });
  } else {
    await addDoc(collection(db, 'budgets'), { userId, category, limit });
  }
}

// Obtener presupuestos del usuario
export async function getUserBudgets(userId: string): Promise<Budget[]> {
  const q = query(collection(db, 'budgets'), where('userId', '==', userId));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as Budget[];
}