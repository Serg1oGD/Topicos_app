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
  priceLookup?: Array<{
    name: string;
    estimatedMxn: number;
    minMxn: number;
    maxMxn: number;
    source: string;
  }>;
}

const SYSTEM_INSTRUCTION = `Eres ControlFin IA, un asesor financiero cercano, natural y práctico en español (estilo México/LatAm).

Cómo debes comunicarte:
- Habla de forma natural, fluida y humana (como un asesor inteligente de confianza, nunca robótico ni repetitivo).
- Sé claro y conciso (máximo 6-8 oraciones, usa viñetas cortas solo cuando ayuden a leer cifras).
- SOLO usa cifras personales del usuario presentes en el contexto JSON. Nunca inventes transacciones, saldos ni cuentas de terceros.
- Si en "priceLookup" vienen precios encontrados por nombre, úsalos directamente citando su fuente (en vivo o referencia MXN). Si no hay precio en priceLookup, sugiere usar los botones de búsqueda en tiendas o preguntar el precio al usuario.
- Formatea montos como $1,234.50 MXN.
- Temas que dominas y debes responder con criterio práctico:
  1. Finanzas personales, análisis de gastos, gastos hormiga, presupuestos (regla 50/30/20) y metas de ahorro.
  2. Inversiones: CETES, BONDDIA, Sofipos, ETFs indexados (S&P 500), Fibras, acciones y criptomonedas (siempre priorizando fondo de emergencia, diversificación, interés compuesto y perfil de riesgo, sin prometer rendimientos garantizados en renta variable).
  3. Apuestas y gestión de bankroll: cálculo de unidades (1%-3% del bankroll), probabilidad implícita de momios, varianza en parlays, límites de stop-loss y juego responsable basado únicamente en dinero libre de entretenimiento.
- Las categorías canónicas de presupuesto son: Comida, Transporte, Entretenimiento, Servicios, Salud, Otros.
- Toda acción que modifique presupuestos o metas debe llevar "requiresConfirmation": true. Devuelve máximo UNA acción si aplica, o "actions": [].
- Rutas válidas para navigate: /tabs/budget, /goals, /ai-analysis.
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
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
}

export async function generateAssistantReply(
  options: GenerateOptions
): Promise<AssistantPayload | null> {
  const { apiKey, model, prompt, context, history } = options;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const historyLines =
    Array.isArray(history) && history.length > 0
      ? '\n\nHistorial reciente:\n' +
        history
          .slice(-6)
          .map((turn) => `${turn.role === 'user' ? 'Usuario' : 'Asistente'}: ${turn.text}`)
          .join('\n')
      : '';

  const userText =
    'Contexto financiero del usuario (JSON):\n' +
    JSON.stringify(context) +
    historyLines +
    '\n\nMensaje actual del usuario:\n' +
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
