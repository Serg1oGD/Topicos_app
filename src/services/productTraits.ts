import { levenshtein, normalizeText } from './assistant/text';

export type ProductTier = 'economico' | 'medio' | 'premium';

export interface ProductTraitMeta {
  traits: string[];
  specsSummary: string;
  tier: ProductTier;
}

export interface TraitConstraints {
  maxPrice?: number;
  minPrice?: number;
  desiredTier?: ProductTier;
  expandedTokens: string[];
}

export const TRAIT_SYNONYMS: Record<string, string[]> = {
  barato: ['economico', 'accesible', 'calidad precio'],
  barata: ['economico', 'accesible', 'calidad precio'],
  baratos: ['economico', 'accesible', 'calidad precio'],
  economico: ['barato', 'accesible', 'calidad precio'],
  economica: ['barato', 'accesible', 'calidad precio'],
  accesible: ['economico', 'barato', 'calidad precio'],
  premium: ['gama alta', 'pro', 'profesional', 'tope'],
  potente: ['pro', 'profesional', 'gamer', 'rapido', 'rendimiento'],
  trabajo: ['oficina', 'productividad', 'programar', 'estudiar', 'escuela'],
  trabajar: ['oficina', 'productividad', 'programar', 'ergonomica'],
  oficina: ['trabajo', 'productividad', 'escritorio', 'ergonomica'],
  estudiar: ['universidad', 'escuela', 'ligera', 'portatil', 'lectura'],
  universidad: ['estudiar', 'escuela', 'ligera', 'portatil', 'laptop'],
  programar: ['laptop', 'macbook', 'productividad', 'ram', 'monitor'],
  foto: ['camara', 'fotografia', 'video', '4k'],
  fotos: ['camara', 'fotografia', 'video'],
  camara: ['foto', 'fotografia', 'video', 'lente'],
  musica: ['audio', 'audifonos', 'bocina', 'bluetooth', 'sonido'],
  sonido: ['audio', 'musica', 'bocina', 'cancelacion', 'bluetooth'],
  ruido: ['cancelacion de ruido', 'anc', 'aislamiento'],
  inalambrico: ['bluetooth', 'sin cables', 'wireless'],
  inalambricos: ['bluetooth', 'sin cables', 'wireless'],
  gaming: ['gamer', 'juegos', 'consola', '144hz', 'fps'],
  gamer: ['gaming', 'juegos', 'consola', 'gpu', 'rtx'],
  jugar: ['juegos', 'gaming', 'consola', 'portatil'],
  cocina: ['cocinar', 'hogar', 'electrodomestico', 'cafe', 'freidora'],
  cocinar: ['cocina', 'sin aceite', 'aire', 'microondas', 'estufa'],
  saludable: ['sin aceite', 'ejercicio', 'correr', 'gimnasio', 'fitness'],
  deporte: ['ejercicio', 'correr', 'gps', 'smartwatch', 'tenis', 'gimnasio'],
  correr: ['deporte', 'tenis', 'gps', 'smartwatch', 'ejercicio'],
  transporte: ['movilidad', 'ciudad', 'moto', 'scooter', 'bicicleta', 'ahorro gasolina'],
  movilidad: ['transporte', 'ciudad', 'electrico', 'bicicleta', 'scooter', 'moto'],
  viajar: ['viaje', 'vuelo', 'portatil', 'vacaciones', 'maleta'],
  descansar: ['colchon', 'dormir', 'cama', 'comodo'],
  dormir: ['colchon', 'cama', 'descanso'],
  comoda: ['ergonomica', 'confort', 'descanso', 'oficina'],
  comodo: ['ergonomica', 'confort', 'descanso', 'tenis'],
  inversion: ['rendimiento', 'cetes', 'etf', 'bolsa', 'sp500', 'cripto'],
  invertir: ['rendimiento', 'cetes', 'etf', 'bolsa', 'sp500', 'cripto'],
};

export const PRODUCT_TRAITS_MAP: Record<string, ProductTraitMeta> = {
  'iphone 18 pro max': {
    traits: ['apple', 'ios', 'camara pro', 'pantalla grande', 'titanio', 'gama alta', 'bateria larga', '5g'],
    specsSummary: 'Pantalla grande ProMotion · Cámara triple pro · Máxima batería iOS',
    tier: 'premium',
  },
  'iphone 18 pro': {
    traits: ['apple', 'ios', 'camara pro', 'compacto pro', 'gama alta', '5g'],
    specsSummary: 'Formato Pro compacto · Cámara telefoto · Chip Apple Silicon',
    tier: 'premium',
  },
  'iphone 18': {
    traits: ['apple', 'ios', 'buena camara', 'ligero', '5g'],
    specsSummary: 'iPhone estándar equilibrado · Buena cámara y fluidez iOS',
    tier: 'medio',
  },
  'iphone 16': {
    traits: ['apple', 'ios', 'buena camara', 'calidad precio', '5g'],
    specsSummary: 'Excelente relación calidad-precio dentro del ecosistema Apple',
    tier: 'medio',
  },
  'iphone 15': {
    traits: ['apple', 'ios', 'usb-c', 'economico apple', 'buena camara'],
    specsSummary: 'Entrada accesible a Apple con USB-C y gran cámara',
    tier: 'economico',
  },
  'galaxy s26 ultra': {
    traits: ['android', 'samsung', 'spen', 'zoom', 'pantalla grande', 'camara 200mp', 'gama alta'],
    specsSummary: 'S-Pen integrado · Zoom avanzado · Pantalla AMOLED gigante',
    tier: 'premium',
  },
  'galaxy s25 ultra': {
    traits: ['android', 'samsung', 'spen', 'zoom', 'camara', 'gama alta'],
    specsSummary: 'Gama alta Android con S-Pen y fotografía nocturna',
    tier: 'premium',
  },
  'galaxy a55': {
    traits: ['android', 'samsung', 'economico', 'buena bateria', 'pantalla amoled', 'calidad precio'],
    specsSummary: 'Gama media resistente al agua · Gran batería y pantalla AMOLED',
    tier: 'economico',
  },
  'redmi note': {
    traits: ['xiaomi', 'android', 'barato', 'economico', 'carga rapida', 'buena bateria', 'calidad precio'],
    specsSummary: 'Súper calidad-precio · Carga rápida y gran batería por menos dinero',
    tier: 'economico',
  },
  'motorola edge': {
    traits: ['motorola', 'android', 'barato', 'economico', 'pantalla curva', 'carga rapida'],
    specsSummary: 'Android limpio, ligero y con carga rápida accesible',
    tier: 'economico',
  },
  pixel: {
    traits: ['google', 'android', 'mejor camara', 'ia', 'foto', 'android puro'],
    specsSummary: 'Fotografía computacional top · Android puro con funciones IA',
    tier: 'medio',
  },
  'macbook pro': {
    traits: ['apple', 'laptop', 'programar', 'edicion video', 'potente', 'pantalla miniled', 'profesional'],
    specsSummary: 'Potencia profesional para programación, diseño y edición pesada',
    tier: 'premium',
  },
  'macbook air': {
    traits: ['apple', 'laptop', 'ligera', 'silenciosa', 'universidad', 'programar', 'bateria larga', 'portatil'],
    specsSummary: 'Ultraligera, sin ventiladores y hasta 18h de batería real',
    tier: 'medio',
  },
  'laptop gamer': {
    traits: ['windows', 'gaming', 'rtx', 'gpu', '144hz', 'potente', 'juegos', 'ingenieria'],
    specsSummary: 'Gráficos dedicados RTX y pantalla rápida para gaming o 3D',
    tier: 'premium',
  },
  laptop: {
    traits: ['windows', 'oficina', 'estudiar', 'universidad', 'trabajo', 'accesible', 'portatil'],
    specsSummary: 'Versátil para oficina, clases, navegación y trabajo diario',
    tier: 'economico',
  },
  'ipad air': {
    traits: ['tablet', 'apple', 'dibujar', 'estudiar', 'universidad', 'ligera', 'notas'],
    specsSummary: 'Ideal para apuntes, ilustración, lectura y productividad portátil',
    tier: 'medio',
  },
  ipad: {
    traits: ['tablet', 'apple', 'estudiar', 'netflix', 'economico', 'lectura'],
    specsSummary: 'Tablet Apple accesible para estudio, multimedia y tareas diarias',
    tier: 'economico',
  },
  kindle: {
    traits: ['leer', 'libros', 'lectura', 'tinta electronica', 'sin reflejos', 'bateria semanas', 'barato'],
    specsSummary: 'Pantalla antirreflejo tipo papel · Semanas de batería para leer',
    tier: 'economico',
  },
  'monitor gamer': {
    traits: ['pantalla', '144hz', 'curvo', 'gaming', 'programar', 'oficina', 'escritorio'],
    specsSummary: 'Alta tasa de refresco y nitidez para gaming o doble pantalla',
    tier: 'medio',
  },
  'airpods max': {
    traits: ['audifonos', 'diadema', 'cancelacion de ruido', 'apple', 'audio espacial', 'premium'],
    specsSummary: 'Diadema premium de aluminio con cancelación activa de ruido',
    tier: 'premium',
  },
  'airpods pro': {
    traits: ['audifonos', 'cancelacion de ruido', 'bluetooth', 'apple', 'in-ear', 'compactos', 'viaje'],
    specsSummary: 'In-ear con cancelación activa de ruido y modo transparencia',
    tier: 'medio',
  },
  audifonos: {
    traits: ['bluetooth', 'inalambricos', 'musica', 'cancelacion de ruido', 'diadema', 'baratos', 'gimnasio'],
    specsSummary: 'Audio inalámbrico cómodo para música, llamadas o gimnasio',
    tier: 'economico',
  },
  'apple watch': {
    traits: ['reloj inteligente', 'smartwatch', 'ejercicio', 'salud', 'gps', 'correr', 'notificaciones'],
    specsSummary: 'Monitoreo cardíaco, GPS deportivo y notificaciones en muñeca',
    tier: 'medio',
  },
  bocina: {
    traits: ['bluetooth', 'portatil', 'fiesta', 'resistente agua', 'musica', 'bajos', 'economica'],
    specsSummary: 'Sonido portátil inalámbrico resistente al agua para reuniones',
    tier: 'economico',
  },
  'ps5 pro': {
    traits: ['consola', 'sony', '4k', 'gaming', 'juegos', 'premium'],
    specsSummary: 'Máxima potencia en consola para jugar en 4K con ray tracing',
    tier: 'premium',
  },
  'playstation 5': {
    traits: ['consola', 'sony', 'juegos', '4k', 'exclusivos', 'sala'],
    specsSummary: 'Consola de nueva generación con SSD ultrarrápido y DualSense',
    tier: 'medio',
  },
  'nintendo switch': {
    traits: ['consola', 'portatil', 'viaje', 'familiar', 'mario', 'zelda', 'economica'],
    specsSummary: 'Híbrida portátil/TV · Ideal para viajes y juego con amigos',
    tier: 'economico',
  },
  'xbox series s': {
    traits: ['consola', 'barata', 'economica', 'game pass', 'juegos', 'compacta'],
    specsSummary: 'La entrada más económica a nueva generación con Game Pass',
    tier: 'economico',
  },
  'steam deck': {
    traits: ['consola portatil', 'pc gaming', 'viaje', 'steam', 'juegos'],
    specsSummary: 'Lleva tu biblioteca de PC/Steam a cualquier viaje',
    tier: 'medio',
  },
  'silla gamer': {
    traits: ['silla ergonomica', 'oficina', 'trabajar', 'espalda', 'comoda', 'lumbar', 'escritorio'],
    specsSummary: 'Soporte lumbar y comodidad para jornadas largas frente a la PC',
    tier: 'economico',
  },
  'smart tv 65': {
    traits: ['pantalla grande', '4k', 'cine en casa', 'sala', 'streaming', 'peliculas'],
    specsSummary: 'Gran formato 65" 4K ideal para sala amplia y cine en casa',
    tier: 'medio',
  },
  'smart tv': {
    traits: ['pantalla', '4k', 'netflix', 'streaming', 'economica', 'sala', 'recamara'],
    specsSummary: 'Smart TV 55" equilibrada para streaming, deportes y consola',
    tier: 'economico',
  },
  'freidora de aire': {
    traits: ['cocina', 'sin aceite', 'saludable', 'rapida', 'barata', 'economica', 'hogar'],
    specsSummary: 'Cocina crujiente casi sin aceite, rápida y fácil de limpiar',
    tier: 'economico',
  },
  cafetera: {
    traits: ['cafe', 'espresso', 'capsulas', 'cocina', 'oficina', 'manana'],
    specsSummary: 'Prepara espresso o americano en segundos desde casa',
    tier: 'economico',
  },
  'aspiradora robot': {
    traits: ['limpieza', 'automatica', 'pelo mascota', 'hogar', 'inteligente', 'ahorra tiempo'],
    specsSummary: 'Barre y aspira automáticamente mientras trabajas o sales',
    tier: 'medio',
  },
  colchon: {
    traits: ['dormir', 'descanso', 'espuma memoria', 'cama', 'espalda', 'comodo'],
    specsSummary: 'Confort ortopédico y soporte para mejorar la calidad de sueño',
    tier: 'medio',
  },
  'scooter electrico': {
    traits: ['movilidad', 'electrico', 'ciudad', 'plegable', 'ahorrar transporte', 'ecologico'],
    specsSummary: 'Movilidad urbana plegable para trayectos cortos sin tráfico',
    tier: 'economico',
  },
  'bicicleta electrica': {
    traits: ['movilidad', 'electrica', 'ejercicio', 'ciudad', 'sin gasolina'],
    specsSummary: 'Pedaleo asistido ideal para ir al trabajo sin llegar cansado',
    tier: 'medio',
  },
  motocicleta: {
    traits: ['transporte', 'rapida', 'ahorro gasolina', 'trabajo', 'ciudad'],
    specsSummary: 'Bajo consumo de combustible y agilidad total en ciudad',
    tier: 'medio',
  },
  tenis: {
    traits: ['correr', 'caminar', 'deporte', 'comodos', 'moda', 'gimnasio'],
    specsSummary: 'Amortiguación y comodidad para correr, entrenar o uso diario',
    tier: 'economico',
  },
  cetes: {
    traits: ['inversion segura', 'renta fija', 'gobierno', 'bajo riesgo', 'liquidez', 'desde 100 pesos'],
    specsSummary: 'Deuda gubernamental de bajo riesgo · Inversión desde $100 MXN',
    tier: 'economico',
  },
  sp500: {
    traits: ['etf', 'bolsa', 'largo plazo', 'diversificado', '500 empresas', 'dolares', 'inversion'],
    specsSummary: 'Invierte en las 500 empresas más grandes de EE. UU. en un solo ETF',
    tier: 'medio',
  },
  bitcoin: {
    traits: ['criptomoneda', 'alta volatilidad', 'largo plazo', 'fraccionable', 'descentralizado'],
    specsSummary: 'Criptomoneda líder · Se puede comprar en fracciones desde $100 MXN',
    tier: 'premium',
  },
};

export function parseTraitSearchConstraints(query: string): TraitConstraints {
  const norm = normalizeText(query);
  let maxPrice: number | undefined;
  let minPrice: number | undefined;

  const maxMatch = norm.match(
    /(?:menos de|maximo|max|hasta|tope de|bajo|no mas de|por debajo de)\s*\$?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(mil|k)?/i
  );
  if (maxMatch) {
    const base = parseFloat(maxMatch[1].replace(/,/g, ''));
    if (Number.isFinite(base) && base > 0) {
      maxPrice = base * (maxMatch[2] ? 1000 : 1);
    }
  }

  const minMatch = norm.match(
    /(?:mas de|minimo|desde|arriba de)\s*\$?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(mil|k)?/i
  );
  if (minMatch) {
    const base = parseFloat(minMatch[1].replace(/,/g, ''));
    if (Number.isFinite(base) && base > 0) {
      minPrice = base * (minMatch[2] ? 1000 : 1);
    }
  }

  let desiredTier: ProductTier | undefined;
  if (/\b(barato|barata|baratos|economico|economica|economicos|accesible|gama baja)\b/.test(norm)) {
    desiredTier = 'economico';
  } else if (/\b(premium|gama alta|tope de gama|profesional)\b/.test(norm)) {
    desiredTier = 'premium';
  }

  const rawTokens = norm
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const expandedSet = new Set<string>(rawTokens);
  for (const token of rawTokens) {
    const syns = TRAIT_SYNONYMS[token];
    if (syns) {
      for (const s of syns) {
        for (const st of s.split(/\s+/)) {
          expandedSet.add(st);
        }
      }
    }
  }

  return {
    maxPrice,
    minPrice,
    desiredTier,
    expandedTokens: Array.from(expandedSet),
  };
}

export function scoreTraitsMatch(
  keyword: string,
  estimatedMxn: number,
  constraints: TraitConstraints
): { traitScore: number; matchedTraits: string[]; meta?: ProductTraitMeta } {
  const meta = PRODUCT_TRAITS_MAP[keyword];
  if (!meta) {
    let score = 0;
    if (constraints.maxPrice && estimatedMxn <= constraints.maxPrice) score += 8;
    if (constraints.maxPrice && estimatedMxn > constraints.maxPrice * 1.15) score -= 25;
    return { traitScore: score, matchedTraits: [] };
  }

  let traitScore = 0;
  const matchedTraits: string[] = [];

  for (const trait of meta.traits) {
    const traitNorm = normalizeText(trait);
    const traitTokens = traitNorm.split(/\s+/).filter((t) => t.length >= 2);
    const matched = traitTokens.some((tt) =>
      constraints.expandedTokens.some(
        (qt) =>
          qt === tt ||
          (qt.length >= 4 && tt.startsWith(qt)) ||
          (qt.length >= 5 && tt.length >= 5 && levenshtein(qt, tt) <= 1)
      )
    );
    if (matched) {
      traitScore += 18;
      matchedTraits.push(trait);
    }
  }

  if (constraints.desiredTier && meta.tier === constraints.desiredTier) {
    traitScore += 14;
  }

  if (constraints.maxPrice) {
    if (estimatedMxn <= constraints.maxPrice) {
      traitScore += 16;
    } else if (estimatedMxn <= constraints.maxPrice * 1.1) {
      traitScore += 4;
    } else {
      traitScore -= 45;
    }
  }

  if (constraints.minPrice && estimatedMxn < constraints.minPrice * 0.8) {
    traitScore -= 25;
  }

  return {
    traitScore,
    matchedTraits: matchedTraits.slice(0, 3),
    meta,
  };
}
