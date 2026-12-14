import type { AssistantContext } from './gemini';
import { generateAssistantReply } from './gemini';
import { verifyFirebaseToken } from './firebase';

export interface Env {
  GEMINI_API_KEY: string;
  FIREBASE_PROJECT_ID: string;
  GEMINI_MODEL?: string;
  ALLOWED_ORIGIN?: string;
}

interface AssistantRequestBody {
  prompt?: unknown;
  context?: unknown;
  history?: unknown;
}

const MAX_PROMPT_LENGTH = 1000;
const MAX_CONTEXT_LENGTH = 12_000;

function corsHeaders(env: Env): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, content-type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResponse(
  body: unknown,
  status: number,
  env: Env
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(env),
    },
  });
}

function asContext(value: unknown): AssistantContext | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;

  const serialized = JSON.stringify(value);
  if (serialized.length > MAX_CONTEXT_LENGTH) return null;

  return value as AssistantContext;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }

    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/health') {
      return jsonResponse({ ok: true }, 200, env);
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'method_not_allowed' }, 405, env);
    }

    if (!env.GEMINI_API_KEY) {
      return jsonResponse({ error: 'worker_misconfigured' }, 503, env);
    }

    const authHeader = request.headers.get('Authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return jsonResponse({ error: 'missing_token' }, 401, env);
    }

    const user = await verifyFirebaseToken(token, env.FIREBASE_PROJECT_ID);
    if (!user) {
      return jsonResponse({ error: 'invalid_token' }, 401, env);
    }

    let body: AssistantRequestBody;
    try {
      body = (await request.json()) as AssistantRequestBody;
    } catch {
      return jsonResponse({ error: 'invalid_json' }, 400, env);
    }

    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt || prompt.length > MAX_PROMPT_LENGTH) {
      return jsonResponse({ error: 'invalid_prompt' }, 400, env);
    }

    const context = asContext(body.context);
    if (!context) {
      return jsonResponse({ error: 'invalid_context' }, 400, env);
    }

    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (h): h is { role: 'user' | 'assistant'; text: string } =>
              Boolean(h) &&
              typeof h === 'object' &&
              ((h as any).role === 'user' || (h as any).role === 'assistant') &&
              typeof (h as any).text === 'string'
          )
          .slice(-6)
      : undefined;

    const payload = await generateAssistantReply({
      apiKey: env.GEMINI_API_KEY,
      model: env.GEMINI_MODEL || 'gemini-2.5-flash',
      prompt,
      context,
      history,
    });

    if (!payload) {
      return jsonResponse({ error: 'assistant_unavailable' }, 502, env);
    }

    return jsonResponse(payload, 200, env);
  },
};
