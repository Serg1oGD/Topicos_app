import {
  ASSISTANT_RESPONSE_SCHEMA,
  parseAssistantPayload,
  type AssistantPayload,
} from '../../shared/assistantContract';

/** Resumen que la app envía al Worker (sin IDs ni detalle sensible). */
export interface AssistantContext {
  totals: {
    income: number;
    expense: number;
    balance: number;
    savingsRate: number;
  };
  spentByCategory: Record<string, number>;
  budgetsByCategory: Record<string, number>;
  topExpenseCategory: { category: string; amount: number } | null;
  recentTransactions: Array<{
    title: string;
    category: string;
    type: 'income' | 'expense';
    amount: number;
    date: string;
  }>;
  goals: Array<{
    name: string;
    targetAmount: number;
    savedAmount: number;
    monthlyContribution: number;
  }>;
}

const SYSTEM_INSTRUCTION = `Eres el asistente financiero de ControlFin, una app de finanzas personales.

Reglas estrictas:
- Responde siempre en español, con un tono cercano y claro. Sé breve (máximo 6 oraciones).
- SOLO tienes los datos del usuario autenticado que vienen en el contexto JSON. No inventes cifras, movimientos ni usuarios. No tienes acceso a datos de terceros.
- NO tienes acceso a internet ni a precios en tiempo real. Si el usuario quiere ahorrar para comprar algo, pregúntale el precio aproximado; nunca lo inventes.
- Formatea los montos como $1,234.50 (MXN).
- Las categorías válidas son exactamente: Comida, Transporte, Entretenimiento, Servicios, Salud, Otros.
- Toda acción que modifique presupuestos o metas debe llevar "requiresConfirmation": true. Nunca afirmes que ya ejecutaste un cambio; solo propón.
- Devuelve como máximo UNA acción por respuesta. Si no hace falta ninguna acción, devuelve "actions": [].
- Acciones disponibles:
  * {"type":"budget.set","category":"Comida","limit":2500,"requiresConfirmation":true}
  * {"type":"budget.setMany","budgets":[{"category":"Comida","limit":2500}],"requiresConfirmation":true}
  * {"type":"goal.create","name":"iPhone 16","targetAmount":18000,"monthlyContribution":1500,"requiresConfirmation":true}
  * {"type":"navigate","route":"/tabs/budget"}
- Rutas válidas para navigate: /tabs/budget, /goals, /ai-analysis.
- Si el usuario pide crear un presupuesto, propón límites razonables basados en sus ingresos/gastos (regla 50/30/20 adaptada) usando budget.setMany.
- Responde ÚNICAMENTE con el objeto JSON del esquema: {"reply": string, "actions": [...]}.`;

interface GeminiCandidate {
  content?: { parts?: Array<{ text?: string }> };
  finishReason?: string;
}

interface GeminiResponse {
  candidates?: GeminiCandidate[];
  error?: { message?: string };
}

export interface GenerateOptions {
  apiKey: string;
  model: string;
  prompt: string;
  context: AssistantContext;
}

export async function generateAssistantReply(
  options: GenerateOptions
): Promise<AssistantPayload | null> {
  const { apiKey, model, prompt, context } = options;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const userText =
    'Contexto financiero del usuario (JSON):\n' +
    JSON.stringify(context) +
    '\n\nMensaje del usuario:\n' +
    prompt;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents: [{ role: 'user', parts: [{ text: userText }] }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 900,
        responseMimeType: 'application/json',
        responseSchema: ASSISTANT_RESPONSE_SCHEMA,
      },
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    console.error('[gemini] Error HTTP', response.status, detail.slice(0, 300));
    return null;
  }

  const data = (await response.json()) as GeminiResponse;

  if (data.error) {
    console.error('[gemini] Error de API:', data.error.message);
    return null;
  }

  const text = data.candidates?.[0]?.content?.parts?.find((part) => part.text)?.text;
  if (!text) return null;

  return parseAssistantPayload(text);
}
