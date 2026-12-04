import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth } from './firebaseConfig';

const LEGACY_GOALS_KEY = 'savings_goals';

export const GOAL_CATEGORIES = [
  'Producto',
  'Tecnología',
  'Viaje',
  'Emergencia',
  'Hogar',
  'Vehículo',
  'Educación',
  'Otro',
] as const;

export type GoalCategory = (typeof GOAL_CATEGORIES)[number];

export interface SavingsGoal {
  id: string;
  userId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  category: GoalCategory;
  targetDate?: string;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface CreateGoalInput {
  name: string;
  targetAmount: number;
  currentAmount?: number;
  category?: GoalCategory;
  targetDate?: string;
  notes?: string;
}

export const GOAL_CATEGORY_META: Record<
  GoalCategory,
  { icon: string; color: string; bg: string }
> = {
  Producto: { icon: 'bag-handle-outline', color: '#5E42E2', bg: '#F1EEFF' },
  Tecnología: { icon: 'phone-portrait-outline', color: '#6366F1', bg: '#EEF2FF' },
  Viaje: { icon: 'airplane-outline', color: '#0EA5E9', bg: '#E0F2FE' },
  Emergencia: { icon: 'shield-checkmark-outline', color: '#10B981', bg: '#ECFDF5' },
  Hogar: { icon: 'home-outline', color: '#F59E0B', bg: '#FFFBEB' },
  Vehículo: { icon: 'car-sport-outline', color: '#EF4444', bg: '#FEF2F2' },
  Educación: { icon: 'school-outline', color: '#8B5CF6', bg: '#F5F3FF' },
  Otro: { icon: 'sparkles-outline', color: '#6B7280', bg: '#F3F4F6' },
};

function getStorageKey(userId: string): string {
  return `savings_goals_${userId}`;
}

function resolveUserId(explicitUserId?: string): string | null {
  const currentUid = auth.currentUser?.uid ?? null;
  if (explicitUserId) {
    if (currentUid && explicitUserId !== currentUid) {
      throw new Error('Acceso denegado: solo puedes consultar o modificar tus propias metas.');
    }
    return explicitUserId;
  }
  return currentUid;
}

function normalizeGoal(raw: Partial<SavingsGoal>, userId: string): SavingsGoal | null {
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  const targetAmount = Number(raw.targetAmount);
  if (!name || !Number.isFinite(targetAmount) || targetAmount <= 0) {
    return null;
  }

  const currentAmountRaw = Number(raw.currentAmount);
  const currentAmount =
    Number.isFinite(currentAmountRaw) && currentAmountRaw >= 0 ? currentAmountRaw : 0;

  const category: GoalCategory = GOAL_CATEGORIES.includes(raw.category as GoalCategory)
    ? (raw.category as GoalCategory)
    : inferGoalCategory(name);

  const now = Date.now();
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `${now}-${Math.random().toString(36).slice(2, 7)}`,
    userId,
    name,
    targetAmount: Math.round(targetAmount * 100) / 100,
    currentAmount: Math.round(currentAmount * 100) / 100,
    category,
    targetDate: typeof raw.targetDate === 'string' && raw.targetDate.trim() ? raw.targetDate.trim() : undefined,
    notes: typeof raw.notes === 'string' && raw.notes.trim() ? raw.notes.trim() : undefined,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : now,
  };
}

export function inferGoalCategory(name: string): GoalCategory {
  const normalized = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (
    /iphone|samsung|galaxy|macbook|laptop|ipad|airpods|watch|ps5|playstation|xbox|nintendo|switch|pc|monitor|tv|tele|celular|telefono|audifonos|camara|tablet/.test(
      normalized
    )
  ) {
    return 'Tecnología';
  }
  if (/viaje|vuelo|vacacion|europa|japon|cancun|hotel|playa|turismo/.test(normalized)) {
    return 'Viaje';
  }
  if (/emergencia|colchon|respaldo|imprevisto|salud|seguro/.test(normalized)) {
    return 'Emergencia';
  }
  if (/casa|depto|departamento|mueble|sala|cocina|refri|lavadora|hogar|renta/.test(normalized)) {
    return 'Hogar';
  }
  if (/auto|carro|coche|moto|motocicleta|bici|bicicleta|camioneta|vehiculo/.test(normalized)) {
    return 'Vehículo';
  }
  if (/curso|universidad|maestria|escuela|diplomado|idioma|libro|educacion/.test(normalized)) {
    return 'Educación';
  }
  return 'Producto';
}

export async function loadGoals(userId?: string): Promise<SavingsGoal[]> {
  const uid = resolveUserId(userId);
  if (!uid) return [];

  try {
    const key = getStorageKey(uid);
    let raw = await AsyncStorage.getItem(key);

    // Migrar datos legados una única vez si aún no existe clave por usuario
    if (raw === null) {
      const legacyRaw = await AsyncStorage.getItem(LEGACY_GOALS_KEY);
      if (legacyRaw) {
        raw = legacyRaw;
        await AsyncStorage.setItem(key, legacyRaw);
        await AsyncStorage.removeItem(LEGACY_GOALS_KEY);
      }
    }

    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map((item) => normalizeGoal(item, uid))
      .filter((item): item is SavingsGoal => item !== null)
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    console.error('Error loading savings goals:', error);
    return [];
  }
}

export async function saveGoals(goals: SavingsGoal[], userId?: string): Promise<void> {
  const uid = resolveUserId(userId);
  if (!uid) {
    throw new Error('Debes iniciar sesión para guardar tus metas de ahorro.');
  }

  try {
    const sanitized = goals
      .map((g) => normalizeGoal(g, uid))
      .filter((g): g is SavingsGoal => g !== null);
    await AsyncStorage.setItem(getStorageKey(uid), JSON.stringify(sanitized));
  } catch (error) {
    console.error('Error saving savings goals:', error);
    throw error;
  }
}

export async function addGoal(input: CreateGoalInput, userId?: string): Promise<SavingsGoal> {
  const uid = resolveUserId(userId);
  if (!uid) {
    throw new Error('Debes iniciar sesión para crear una meta de ahorro.');
  }

  const now = Date.now();
  const goal = normalizeGoal(
    {
      id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
      userId: uid,
      name: input.name,
      targetAmount: input.targetAmount,
      currentAmount: input.currentAmount ?? 0,
      category: input.category ?? inferGoalCategory(input.name),
      targetDate: input.targetDate,
      notes: input.notes,
      createdAt: now,
      updatedAt: now,
    },
    uid
  );

  if (!goal) {
    throw new Error('La meta debe tener un nombre válido y un monto objetivo mayor a 0.');
  }

  const currentGoals = await loadGoals(uid);
  const updatedGoals = [goal, ...currentGoals];
  await saveGoals(updatedGoals, uid);
  return goal;
}

export async function updateGoal(
  goalId: string,
  updates: Partial<Omit<SavingsGoal, 'id' | 'userId' | 'createdAt'>>,
  userId?: string
): Promise<SavingsGoal | null> {
  const uid = resolveUserId(userId);
  if (!uid) return null;

  const currentGoals = await loadGoals(uid);
  const index = currentGoals.findIndex((g) => g.id === goalId);
  if (index === -1) return null;

  const merged = normalizeGoal(
    {
      ...currentGoals[index],
      ...updates,
      updatedAt: Date.now(),
    },
    uid
  );

  if (!merged) return null;

  const updatedGoals = currentGoals.map((g, idx) => (idx === index ? merged : g));
  await saveGoals(updatedGoals, uid);
  return merged;
}

export async function depositToGoal(
  goalId: string,
  deltaAmount: number,
  userId?: string
): Promise<SavingsGoal | null> {
  const uid = resolveUserId(userId);
  if (!uid || !Number.isFinite(deltaAmount)) return null;

  const currentGoals = await loadGoals(uid);
  const existing = currentGoals.find((g) => g.id === goalId);
  if (!existing) return null;

  const nextAmount = Math.max(0, existing.currentAmount + deltaAmount);
  return updateGoal(goalId, { currentAmount: nextAmount }, uid);
}

export async function deleteGoal(goalId: string, userId?: string): Promise<void> {
  const uid = resolveUserId(userId);
  if (!uid) return;

  const currentGoals = await loadGoals(uid);
  const updatedGoals = currentGoals.filter((g) => g.id !== goalId);
  await saveGoals(updatedGoals, uid);
}

export function findMatchingGoal(goals: SavingsGoal[], query: string): SavingsGoal | null {
  const normalizedQuery = query
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (!normalizedQuery || goals.length === 0) return null;

  const stopWords = new Set([
    'el',
    'la',
    'los',
    'las',
    'un',
    'una',
    'unos',
    'unas',
    'de',
    'del',
    'para',
    'con',
    'mi',
    'mis',
    'que',
    'puedo',
    'comprar',
    'quiero',
    'meta',
    'ahorro',
    'dinero',
    'tengo',
  ]);

  const queryTokens = normalizedQuery
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stopWords.has(t));

  let bestMatch: { goal: SavingsGoal; score: number } | null = null;

  for (const goal of goals) {
    const normalizedName = goal.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

    if (normalizedQuery.includes(normalizedName) || normalizedName.includes(normalizedQuery)) {
      return goal;
    }

    const nameTokens = normalizedName.split(/\s+/).filter((t) => t.length >= 2 && !stopWords.has(t));
    if (nameTokens.length === 0) continue;

    const overlap = nameTokens.filter((token) => queryTokens.includes(token)).length;
    const score = overlap / nameTokens.length;
    if (overlap >= 1 && score >= 0.5 && (!bestMatch || score > bestMatch.score)) {
      bestMatch = { goal, score };
    }
  }

  return bestMatch ? bestMatch.goal : null;
}

export function getGoalsSummary(goals: SavingsGoal[]) {
  const totalSaved = goals.reduce((sum, g) => sum + g.currentAmount, 0);
  const totalTarget = goals.reduce((sum, g) => sum + g.targetAmount, 0);
  const completedCount = goals.filter((g) => g.currentAmount >= g.targetAmount).length;
  const activeCount = goals.length - completedCount;
  const overallProgress = totalTarget > 0 ? Math.min((totalSaved / totalTarget) * 100, 100) : 0;

  return {
    totalSaved,
    totalTarget,
    completedCount,
    activeCount,
    overallProgress,
  };
}
