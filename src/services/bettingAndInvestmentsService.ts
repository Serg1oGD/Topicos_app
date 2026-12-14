import type { Transaction } from './firestoreService';

export interface BettingSummary {
  totalStaked: number;
  totalWinnings: number;
  netResult: number;
  txCount: number;
  roiPct: number;
}

export interface InvestingSummary {
  totalInvested: number;
  totalReturns: number;
  netFlow: number;
  txCount: number;
}

export interface BettingAndInvestingMetrics {
  betting: BettingSummary;
  investing: InvestingSummary;
}

export interface OddsAnalysis {
  format: 'american' | 'decimal';
  rawLabel: string;
  decimalOdds: number;
  impliedProbabilityPct: number;
  stake?: number;
  netProfit?: number;
  totalReturn?: number;
}

export interface CompoundProjection {
  initialAmount: number;
  monthlyContribution: number;
  annualRatePct: number;
  years: number;
  totalContributed: number;
  finalAmount: number;
  interestEarned: number;
}

const BETTING_KEYWORDS = [
  'apuesta',
  'apuestas',
  'apostar',
  'casino',
  'caliente',
  'bet365',
  'codere',
  'playdoit',
  'strendus',
  'betway',
  '1xbet',
  'parlay',
  'momio',
  'momios',
  'cuota',
  'cuotas',
  'quiniela',
  'poker',
  'loteria',
  'melate',
  'ruleta',
  'tragamonedas',
  'sportsbook',
  'bankroll',
];

const INVESTING_KEYWORDS = [
  'inversion',
  'inversiones',
  'invertir',
  'cetes',
  'cete',
  'bonddia',
  'sofipo',
  'sofipos',
  'finsus',
  'nu ',
  'cajita nu',
  'stori',
  'gbm',
  'bursanet',
  'etf',
  'etfs',
  'voo',
  'ivvpeso',
  'qqq',
  'sp500',
  's&p 500',
  'fibra',
  'fibras',
  'accion',
  'acciones',
  'bolsa',
  'bitcoin',
  'ethereum',
  'solana',
  'cripto',
  'crypto',
  'rendimiento',
  'interes compuesto',
  'portafolio',
  'pagare',
];

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function isBettingTransaction(tx: Pick<Transaction, 'title' | 'category'>): boolean {
  const cat = normalize(tx.category || '');
  const title = normalize(tx.title || '');
  if (cat === 'apuestas' || cat === 'apuesta') return true;
  return BETTING_KEYWORDS.some((kw) => title.includes(kw.trim()));
}

export function isInvestingTransaction(tx: Pick<Transaction, 'title' | 'category'>): boolean {
  const cat = normalize(tx.category || '');
  const title = normalize(tx.title || '');
  if (cat === 'inversiones' || cat === 'inversion') return true;
  return INVESTING_KEYWORDS.some((kw) => title.includes(kw.trim()));
}

export function summarizeBettingAndInvesting(
  transactions: Transaction[]
): BettingAndInvestingMetrics {
  let totalStaked = 0;
  let totalWinnings = 0;
  let bettingCount = 0;

  let totalInvested = 0;
  let totalReturns = 0;
  let investingCount = 0;

  for (const tx of transactions) {
    if (isBettingTransaction(tx)) {
      bettingCount += 1;
      if (tx.type === 'expense') totalStaked += tx.amount;
      else totalWinnings += tx.amount;
    } else if (isInvestingTransaction(tx)) {
      investingCount += 1;
      if (tx.type === 'expense') totalInvested += tx.amount;
      else totalReturns += tx.amount;
    }
  }

  const netResult = totalWinnings - totalStaked;
  const roiPct = totalStaked > 0 ? (netResult / totalStaked) * 100 : 0;

  return {
    betting: {
      totalStaked,
      totalWinnings,
      netResult,
      txCount: bettingCount,
      roiPct,
    },
    investing: {
      totalInvested,
      totalReturns,
      netFlow: totalReturns - totalInvested,
      txCount: investingCount,
    },
  };
}

/**
 * Analiza momios americanos (+150, -120) o decimales (2.10, 1.85) mencionados en un prompt.
 */
export function parseAndAnalyzeOdds(prompt: string, stake?: number): OddsAnalysis | null {
  // 1. Momio americano explícito (+150, -110, -250)
  const americanMatch = prompt.match(/(?:^|\s)([+-]\d{3,4})(?:\s|$|[.,?])/);
  if (americanMatch) {
    const raw = americanMatch[1];
    const value = parseInt(raw, 10);
    if (Number.isFinite(value) && Math.abs(value) >= 100) {
      const decimalOdds = value > 0 ? 1 + value / 100 : 1 + 100 / Math.abs(value);
      const impliedProbabilityPct = (1 / decimalOdds) * 100;
      const validStake = stake && stake > 0 ? stake : undefined;
      return {
        format: 'american',
        rawLabel: raw,
        decimalOdds,
        impliedProbabilityPct,
        stake: validStake,
        netProfit: validStake ? validStake * (decimalOdds - 1) : undefined,
        totalReturn: validStake ? validStake * decimalOdds : undefined,
      };
    }
  }

  // 2. Cuota decimal explícita ("cuota 2.10", "momio 1.85", "@ 2.40")
  const decimalMatch = prompt.match(/(?:cuota|momio|odds|@)\s*(?:de\s*)?(\d+(?:\.\d{1,2})?)/i);
  if (decimalMatch) {
    const dec = parseFloat(decimalMatch[1]);
    if (Number.isFinite(dec) && dec > 1.01 && dec < 100) {
      const impliedProbabilityPct = (1 / dec) * 100;
      const validStake = stake && stake > 0 ? stake : undefined;
      return {
        format: 'decimal',
        rawLabel: dec.toFixed(2),
        decimalOdds: dec,
        impliedProbabilityPct,
        stake: validStake,
        netProfit: validStake ? validStake * (dec - 1) : undefined,
        totalReturn: validStake ? validStake * dec : undefined,
      };
    }
  }

  return null;
}

export function calculateCompoundProjection(params: {
  initialAmount: number;
  monthlyContribution: number;
  annualRatePct: number;
  years: number;
}): CompoundProjection {
  const initial = Math.max(0, params.initialAmount);
  const monthly = Math.max(0, params.monthlyContribution);
  const years = Math.max(1 / 12, Math.min(40, params.years));
  const totalMonths = Math.max(1, Math.round(years * 12));
  const monthlyRate = Math.max(0, params.annualRatePct) / 100 / 12;

  let balance = initial;
  for (let m = 0; m < totalMonths; m++) {
    balance = balance * (1 + monthlyRate) + monthly;
  }

  const totalContributed = initial + monthly * totalMonths;
  const interestEarned = Math.max(0, balance - totalContributed);

  return {
    initialAmount: initial,
    monthlyContribution: monthly,
    annualRatePct: params.annualRatePct,
    years,
    totalContributed,
    finalAmount: Math.round(balance * 100) / 100,
    interestEarned: Math.round(interestEarned * 100) / 100,
  };
}

export function isBettingQuery(normalizedPrompt: string): boolean {
  return BETTING_KEYWORDS.some((kw) => normalizedPrompt.includes(kw.trim()));
}

export function isInvestingQuery(normalizedPrompt: string): boolean {
  return INVESTING_KEYWORDS.some((kw) => normalizedPrompt.includes(kw.trim()));
}
