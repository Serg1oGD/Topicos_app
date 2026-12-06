import { normalizeText } from './text';

const UNITS: Record<string, number> = {
  cero: 0,
  un: 1,
  uno: 1,
  una: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
};

const TEENS: Record<string, number> = {
  diez: 10,
  once: 11,
  doce: 12,
  trece: 13,
  catorce: 14,
  quince: 15,
  dieciseis: 16,
  diecisiete: 17,
  dieciocho: 18,
  diecinueve: 19,
};

const TWENTIES: Record<string, number> = {
  veinte: 20,
  veintiuno: 21,
  veintiun: 21,
  veintiuna: 21,
  veintidos: 22,
  veintitres: 23,
  veinticuatro: 24,
  veinticinco: 25,
  veintiseis: 26,
  veintisiete: 27,
  veintiocho: 28,
  veintinueve: 29,
};

const TENS: Record<string, number> = {
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  setenta: 70,
  ochenta: 80,
  noventa: 90,
};

const HUNDREDS: Record<string, number> = {
  cien: 100,
  ciento: 100,
  doscientos: 200,
  doscientas: 200,
  trescientos: 300,
  trescientas: 300,
  cuatrocientos: 400,
  cuatrocientas: 400,
  quinientos: 500,
  quinientas: 500,
  seiscientos: 600,
  seiscientas: 600,
  setecientos: 700,
  setecientas: 700,
  ochocientos: 800,
  ochocientas: 800,
  novecientos: 900,
  novecientas: 900,
};

const NUMBER_WORDS = new Set<string>([
  ...Object.keys(UNITS),
  ...Object.keys(TEENS),
  ...Object.keys(TWENTIES),
  ...Object.keys(TENS),
  ...Object.keys(HUNDREDS),
  'mil',
  'millon',
  'millones',
  'y',
]);

function parseNumericToken(raw: string): number | null {
  let value = raw.trim();
  if (!value) return null;

  const hasDot = value.includes('.');
  const hasComma = value.includes(',');

  if (hasDot && hasComma) {
    // El separador decimal es el que aparece al final.
    if (value.lastIndexOf(',') > value.lastIndexOf('.')) {
      value = value.replace(/\./g, '').replace(',', '.');
    } else {
      value = value.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = value.split(',');
    const isThousands = parts.length > 2 || (parts.length === 2 && parts[1].length === 3);
    value = isThousands ? value.replace(/,/g, '') : value.replace(',', '.');
  } else if (hasDot) {
    const parts = value.split('.');
    // "1.234.567" se interpreta como separador de miles.
    if (parts.length > 2) value = parts.join('');
  }

  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function suffixMultiplier(suffix: string): number {
  if (suffix === 'k' || suffix === 'mil') return 1_000;
  if (suffix === 'm' || suffix === 'mm' || suffix === 'mdp') return 1_000_000;
  if (suffix === 'millon' || suffix === 'millones') return 1_000_000;
  return 1;
}

function parseNumericAmount(text: string): number | null {
  const regex = /(\d[\d.,]*)\s*(k|mil|mm|m|mdp|millon(?:es)?)?\b/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const token = match[1].replace(/[.,]+$/, '');
    const base = parseNumericToken(token);
    if (base === null) continue;
    return base * suffixMultiplier(match[2] ?? '');
  }

  return null;
}

function parseWordRun(tokens: string[]): number | null {
  let total = 0;
  let current = 0;
  let found = false;
  let hasScale = false;

  for (const token of tokens) {
    if (token === 'y') continue;

    if (token === 'mil') {
      current = (current || 1) * 1_000;
      total += current;
      current = 0;
      found = true;
      hasScale = true;
      continue;
    }

    if (token === 'millon' || token === 'millones') {
      current = (current || 1) * 1_000_000;
      total += current;
      current = 0;
      found = true;
      hasScale = true;
      continue;
    }

    const value =
      HUNDREDS[token] ?? TENS[token] ?? TWENTIES[token] ?? TEENS[token] ?? UNITS[token];

    if (value === undefined) continue;
    current += value;
    found = true;
  }

  const value = total + current;
  if (!found || value <= 0) return null;

  // Evita interpretar "un presupuesto" / "una meta" como el monto 1.
  if (!hasScale && tokens.length === 1 && value < 10) return null;

  return value;
}

function parseWordAmount(text: string): number | null {
  const tokens = text.split(/[^a-z0-9]+/).filter(Boolean);
  let run: string[] = [];

  const flush = (): number | null => {
    if (run.length === 0) return null;
    const parsed = parseWordRun(run);
    run = [];
    return parsed;
  };

  for (const token of tokens) {
    if (NUMBER_WORDS.has(token)) {
      run.push(token);
      continue;
    }
    const parsed = flush();
    if (parsed !== null) return parsed;
  }

  return flush();
}

/**
 * Extrae el primer monto razonable del texto.
 * Soporta: "$2,500.50", "2.5k", "20 mil", "1.5 millones" y "dos mil quinientos".
 */
export function parseAmount(prompt: string): number | null {
  const cleaned = normalizeText(prompt)
    // Ignora fechas (03/12/2026, 2026-12-03) y porcentajes (20%).
    .replace(/\b(?:\d{4}[/-]\d{1,2}[/-]\d{1,2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/g, ' ')
    .replace(/\d+(?:[.,]\d+)?\s*%/g, ' ');

  return parseNumericAmount(cleaned) ?? parseWordAmount(cleaned);
}
