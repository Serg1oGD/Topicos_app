import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import { GoalCategory, inferGoalCategory } from './savingsGoalsService';

const CUSTOM_PRICES_KEY = 'custom_product_prices_v1';

export interface CatalogProductEntry {
  keyword: string;
  aliases?: string[];
  displayName: string;
  estimatedMxn: number;
  minMxn: number;
  maxMxn: number;
  category: GoalCategory;
  alternativeHint?: string;
}

export interface ProductPriceResult {
  displayName: string;
  estimatedMxn: number;
  minMxn: number;
  maxMxn: number;
  category: GoalCategory;
  source: 'custom' | 'catalog';
  alternativeHint?: string;
}

const STOP_WORDS = new Set([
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
  'por',
  'con',
  'en',
  'mi',
  'mis',
  'que',
  'cuesta',
  'vale',
  'precio',
  'precios',
  'busca',
  'buscar',
  'buscame',
  'cuanto',
  'sale',
  'puedo',
  'comprar',
  'comprarme',
  'quiero',
  'meta',
  'ahorro',
  'ahorrar',
  'dinero',
  'tengo',
  'mxn',
  'pesos',
]);

export const EXPANDED_PRODUCT_CATALOG: CatalogProductEntry[] = [
  // Smartphones
  {
    keyword: 'iphone 18 pro max',
    displayName: 'iPhone 18 Pro Max',
    estimatedMxn: 34999,
    minMxn: 32999,
    maxMxn: 39999,
    category: 'Tecnología',
    alternativeHint: 'un iPhone 18 estándar (~$22,999) o iPhone 16/17 Pro en oferta',
  },
  {
    keyword: 'iphone 18 pro',
    displayName: 'iPhone 18 Pro',
    estimatedMxn: 31999,
    minMxn: 29999,
    maxMxn: 35999,
    category: 'Tecnología',
    alternativeHint: 'un iPhone 18 estándar (~$22,999)',
  },
  {
    keyword: 'iphone 18',
    displayName: 'iPhone 18',
    estimatedMxn: 22999,
    minMxn: 21499,
    maxMxn: 25999,
    category: 'Tecnología',
  },
  {
    keyword: 'iphone 17 pro max',
    displayName: 'iPhone 17 Pro Max',
    estimatedMxn: 31999,
    minMxn: 29499,
    maxMxn: 36999,
    category: 'Tecnología',
  },
  {
    keyword: 'iphone 17 pro',
    displayName: 'iPhone 17 Pro',
    estimatedMxn: 28999,
    minMxn: 26999,
    maxMxn: 32999,
    category: 'Tecnología',
  },
  {
    keyword: 'iphone 17',
    displayName: 'iPhone 17',
    estimatedMxn: 21999,
    minMxn: 19999,
    maxMxn: 24499,
    category: 'Tecnología',
  },
  {
    keyword: 'iphone 16 pro max',
    displayName: 'iPhone 16 Pro Max',
    estimatedMxn: 28999,
    minMxn: 26499,
    maxMxn: 32999,
    category: 'Tecnología',
  },
  {
    keyword: 'iphone 16 pro',
    displayName: 'iPhone 16 Pro',
    estimatedMxn: 25999,
    minMxn: 23999,
    maxMxn: 28999,
    category: 'Tecnología',
  },
  {
    keyword: 'iphone 16',
    displayName: 'iPhone 16',
    estimatedMxn: 19999,
    minMxn: 17999,
    maxMxn: 22499,
    category: 'Tecnología',
  },
  {
    keyword: 'iphone 15',
    displayName: 'iPhone 15',
    estimatedMxn: 15999,
    minMxn: 14499,
    maxMxn: 17999,
    category: 'Tecnología',
  },
  {
    keyword: 'iphone',
    displayName: 'iPhone',
    estimatedMxn: 21999,
    minMxn: 15999,
    maxMxn: 34999,
    category: 'Tecnología',
  },
  {
    keyword: 'galaxy s26 ultra',
    aliases: ['samsung s26 ultra', 's26 ultra'],
    displayName: 'Samsung Galaxy S26 Ultra',
    estimatedMxn: 30999,
    minMxn: 28999,
    maxMxn: 34999,
    category: 'Tecnología',
    alternativeHint: 'un Galaxy S25 o S24 Ultra en descuento (~$22,000)',
  },
  {
    keyword: 'galaxy s25 ultra',
    aliases: ['samsung s25 ultra', 's25 ultra'],
    displayName: 'Samsung Galaxy S25 Ultra',
    estimatedMxn: 28999,
    minMxn: 25999,
    maxMxn: 32999,
    category: 'Tecnología',
  },
  {
    keyword: 'galaxy z fold',
    aliases: ['z fold', 'samsung fold'],
    displayName: 'Samsung Galaxy Z Fold',
    estimatedMxn: 39999,
    minMxn: 34999,
    maxMxn: 44999,
    category: 'Tecnología',
  },
  {
    keyword: 'samsung galaxy',
    aliases: ['samsung', 'galaxy'],
    displayName: 'Smartphone Samsung Galaxy',
    estimatedMxn: 14999,
    minMxn: 6999,
    maxMxn: 29999,
    category: 'Tecnología',
  },
  {
    keyword: 'xiaomi',
    aliases: ['redmi', 'poco'],
    displayName: 'Smartphone Xiaomi / Redmi',
    estimatedMxn: 9999,
    minMxn: 4999,
    maxMxn: 19999,
    category: 'Tecnología',
  },
  {
    keyword: 'pixel',
    aliases: ['google pixel'],
    displayName: 'Google Pixel',
    estimatedMxn: 18999,
    minMxn: 13999,
    maxMxn: 24999,
    category: 'Tecnología',
  },
  {
    keyword: 'celular',
    aliases: ['telefono', 'smartphone'],
    displayName: 'Smartphone gama media/alta',
    estimatedMxn: 11999,
    minMxn: 5999,
    maxMxn: 22999,
    category: 'Tecnología',
  },

  // Cómputo & Tablets
  {
    keyword: 'macbook pro',
    displayName: 'MacBook Pro',
    estimatedMxn: 39999,
    minMxn: 34999,
    maxMxn: 58999,
    category: 'Tecnología',
    alternativeHint: 'una MacBook Air (~$23,999) si no requieres GPU Pro',
  },
  {
    keyword: 'macbook air',
    displayName: 'MacBook Air',
    estimatedMxn: 23999,
    minMxn: 19999,
    maxMxn: 29999,
    category: 'Tecnología',
  },
  {
    keyword: 'macbook',
    displayName: 'MacBook',
    estimatedMxn: 25999,
    minMxn: 19999,
    maxMxn: 42999,
    category: 'Tecnología',
  },
  {
    keyword: 'mac mini',
    displayName: 'Mac mini',
    estimatedMxn: 14999,
    minMxn: 12999,
    maxMxn: 24999,
    category: 'Tecnología',
  },
  {
    keyword: 'imac',
    displayName: 'iMac',
    estimatedMxn: 32999,
    minMxn: 29999,
    maxMxn: 42999,
    category: 'Tecnología',
  },
  {
    keyword: 'ipad pro',
    displayName: 'iPad Pro',
    estimatedMxn: 23999,
    minMxn: 21499,
    maxMxn: 31999,
    category: 'Tecnología',
    alternativeHint: 'un iPad Air (~$14,499) o iPad estándar (~$8,999)',
  },
  {
    keyword: 'ipad air',
    displayName: 'iPad Air',
    estimatedMxn: 14499,
    minMxn: 12999,
    maxMxn: 18999,
    category: 'Tecnología',
  },
  {
    keyword: 'ipad',
    displayName: 'iPad',
    estimatedMxn: 8999,
    minMxn: 7499,
    maxMxn: 12999,
    category: 'Tecnología',
  },
  {
    keyword: 'tablet',
    aliases: ['galaxy tab'],
    displayName: 'Tablet',
    estimatedMxn: 7999,
    minMxn: 3999,
    maxMxn: 14999,
    category: 'Tecnología',
  },
  {
    keyword: 'laptop gamer',
    aliases: ['notebook gamer'],
    displayName: 'Laptop Gamer',
    estimatedMxn: 24999,
    minMxn: 17999,
    maxMxn: 38999,
    category: 'Tecnología',
  },
  {
    keyword: 'laptop',
    aliases: ['computadora portatil', 'notebook', 'thinkpad', 'ideapad'],
    displayName: 'Laptop',
    estimatedMxn: 14999,
    minMxn: 8999,
    maxMxn: 24999,
    category: 'Tecnología',
  },
  {
    keyword: 'pc gamer',
    aliases: ['computadora gamer', 'setup gamer'],
    displayName: 'PC Gamer',
    estimatedMxn: 22999,
    minMxn: 14999,
    maxMxn: 39999,
    category: 'Tecnología',
  },
  {
    keyword: 'monitor gamer',
    aliases: ['monitor 4k', 'monitor'],
    displayName: 'Monitor',
    estimatedMxn: 5499,
    minMxn: 2999,
    maxMxn: 11999,
    category: 'Tecnología',
  },
  {
    keyword: 'impresora',
    displayName: 'Impresora Multifuncional',
    estimatedMxn: 4299,
    minMxn: 2499,
    maxMxn: 6999,
    category: 'Tecnología',
  },

  // Audio & Wearables
  {
    keyword: 'airpods max',
    displayName: 'AirPods Max',
    estimatedMxn: 12999,
    minMxn: 11499,
    maxMxn: 13999,
    category: 'Tecnología',
    alternativeHint: 'unos AirPods Pro (~$5,299) o Sony WH-1000XM5 (~$6,499)',
  },
  {
    keyword: 'airpods pro',
    displayName: 'AirPods Pro',
    estimatedMxn: 5299,
    minMxn: 4499,
    maxMxn: 5799,
    category: 'Tecnología',
  },
  {
    keyword: 'airpods',
    displayName: 'AirPods',
    estimatedMxn: 3499,
    minMxn: 2899,
    maxMxn: 4499,
    category: 'Tecnología',
  },
  {
    keyword: 'audifonos',
    aliases: ['sony xm5', 'bose', 'headset'],
    displayName: 'Audífonos Inalámbricos',
    estimatedMxn: 3999,
    minMxn: 1499,
    maxMxn: 7999,
    category: 'Tecnología',
  },
  {
    keyword: 'apple watch ultra',
    displayName: 'Apple Watch Ultra',
    estimatedMxn: 18499,
    minMxn: 16999,
    maxMxn: 19999,
    category: 'Tecnología',
    alternativeHint: 'un Apple Watch estándar (~$9,499)',
  },
  {
    keyword: 'apple watch',
    aliases: ['smartwatch', 'reloj inteligente', 'galaxy watch'],
    displayName: 'Smartwatch / Apple Watch',
    estimatedMxn: 8999,
    minMxn: 3999,
    maxMxn: 11499,
    category: 'Tecnología',
  },
  {
    keyword: 'bocina',
    aliases: ['jbl', 'alexa', 'echo dot', 'sonos'],
    displayName: 'Bocina Bluetooth',
    estimatedMxn: 2999,
    minMxn: 1199,
    maxMxn: 6999,
    category: 'Producto',
  },

  // Gaming
  {
    keyword: 'ps5 pro',
    aliases: ['playstation 5 pro'],
    displayName: 'PlayStation 5 Pro',
    estimatedMxn: 17999,
    minMxn: 16499,
    maxMxn: 19999,
    category: 'Tecnología',
    alternativeHint: 'una PS5 Slim (~$10,999)',
  },
  {
    keyword: 'playstation 5',
    aliases: ['ps5', 'play 5'],
    displayName: 'PlayStation 5',
    estimatedMxn: 10999,
    minMxn: 9499,
    maxMxn: 13499,
    category: 'Tecnología',
  },
  {
    keyword: 'nintendo switch 2',
    aliases: ['switch 2'],
    displayName: 'Nintendo Switch 2',
    estimatedMxn: 11499,
    minMxn: 9999,
    maxMxn: 12999,
    category: 'Tecnología',
    alternativeHint: 'una Nintendo Switch OLED (~$6,999)',
  },
  {
    keyword: 'nintendo switch',
    aliases: ['switch oled', 'switch'],
    displayName: 'Nintendo Switch OLED',
    estimatedMxn: 6999,
    minMxn: 5499,
    maxMxn: 8499,
    category: 'Tecnología',
  },
  {
    keyword: 'xbox series x',
    displayName: 'Xbox Series X',
    estimatedMxn: 11999,
    minMxn: 10499,
    maxMxn: 13999,
    category: 'Tecnología',
    alternativeHint: 'una Xbox Series S (~$6,499)',
  },
  {
    keyword: 'xbox series s',
    aliases: ['xbox'],
    displayName: 'Xbox Series S',
    estimatedMxn: 6499,
    minMxn: 5499,
    maxMxn: 7999,
    category: 'Tecnología',
  },
  {
    keyword: 'steam deck',
    aliases: ['rog ally'],
    displayName: 'Consola Portátil (Steam Deck / ROG Ally)',
    estimatedMxn: 12999,
    minMxn: 9999,
    maxMxn: 17999,
    category: 'Tecnología',
  },
  {
    keyword: 'meta quest',
    aliases: ['lentes vr', 'vr'],
    displayName: 'Meta Quest 3',
    estimatedMxn: 11999,
    minMxn: 8999,
    maxMxn: 14999,
    category: 'Tecnología',
  },
  {
    keyword: 'silla gamer',
    aliases: ['silla ergonomica', 'silla de oficina'],
    displayName: 'Silla Gamer / Ergonómica',
    estimatedMxn: 4299,
    minMxn: 2499,
    maxMxn: 7999,
    category: 'Hogar',
  },

  // TV, Video & Foto
  {
    keyword: 'smart tv 65',
    aliases: ['tv 65', 'pantalla 65', 'television 65'],
    displayName: 'Smart TV 65 pulgadas',
    estimatedMxn: 13999,
    minMxn: 10499,
    maxMxn: 24999,
    category: 'Hogar',
  },
  {
    keyword: 'smart tv',
    aliases: ['tv', 'pantalla', 'television', 'lg oled', 'qled'],
    displayName: 'Smart TV 55 pulgadas',
    estimatedMxn: 9499,
    minMxn: 6499,
    maxMxn: 17999,
    category: 'Hogar',
  },
  {
    keyword: 'proyector',
    displayName: 'Proyector HD / 4K',
    estimatedMxn: 4999,
    minMxn: 2499,
    maxMxn: 11999,
    category: 'Tecnología',
  },
  {
    keyword: 'camara',
    aliases: ['canon', 'sony alpha', 'nikon', 'gopro'],
    displayName: 'Cámara Fotográfica / Acción',
    estimatedMxn: 14999,
    minMxn: 7999,
    maxMxn: 29999,
    category: 'Tecnología',
  },
  {
    keyword: 'drone',
    aliases: ['dji'],
    displayName: 'Drone DJI',
    estimatedMxn: 11999,
    minMxn: 6999,
    maxMxn: 24999,
    category: 'Tecnología',
  },

  // Hogar & Electrodomésticos
  {
    keyword: 'refrigerador',
    aliases: ['refri'],
    displayName: 'Refrigerador',
    estimatedMxn: 14500,
    minMxn: 9500,
    maxMxn: 24999,
    category: 'Hogar',
  },
  {
    keyword: 'lavadora',
    aliases: ['secadora', 'centro de lavado'],
    displayName: 'Lavadora',
    estimatedMxn: 11999,
    minMxn: 7999,
    maxMxn: 19999,
    category: 'Hogar',
  },
  {
    keyword: 'estufa',
    aliases: ['horno'],
    displayName: 'Estufa',
    estimatedMxn: 8999,
    minMxn: 5999,
    maxMxn: 14999,
    category: 'Hogar',
  },
  {
    keyword: 'microondas',
    displayName: 'Horno de Microondas',
    estimatedMxn: 2499,
    minMxn: 1699,
    maxMxn: 3999,
    category: 'Hogar',
  },
  {
    keyword: 'freidora de aire',
    aliases: ['air fryer', 'airfryer', 'freidora'],
    displayName: 'Freidora de Aire',
    estimatedMxn: 2199,
    minMxn: 1299,
    maxMxn: 3899,
    category: 'Hogar',
  },
  {
    keyword: 'cafetera',
    aliases: ['nespresso', 'espresso'],
    displayName: 'Cafetera Espresso',
    estimatedMxn: 3899,
    minMxn: 1699,
    maxMxn: 8999,
    category: 'Hogar',
  },
  {
    keyword: 'aspiradora robot',
    aliases: ['roomba', 'aspiradora'],
    displayName: 'Aspiradora Robot',
    estimatedMxn: 5499,
    minMxn: 2999,
    maxMxn: 11999,
    category: 'Hogar',
  },
  {
    keyword: 'colchon',
    aliases: ['cama', 'recamara'],
    displayName: 'Colchón Matrimonial / Queen',
    estimatedMxn: 8499,
    minMxn: 4999,
    maxMxn: 15999,
    category: 'Hogar',
  },
  {
    keyword: 'sala',
    aliases: ['sofa', 'sillon'],
    displayName: 'Sala / Sofá',
    estimatedMxn: 12999,
    minMxn: 7999,
    maxMxn: 24999,
    category: 'Hogar',
  },
  {
    keyword: 'escritorio',
    displayName: 'Escritorio',
    estimatedMxn: 3299,
    minMxn: 1799,
    maxMxn: 6999,
    category: 'Hogar',
  },
  {
    keyword: 'aire acondicionado',
    aliases: ['minisplit', 'clima'],
    displayName: 'Aire Acondicionado Minisplit',
    estimatedMxn: 8999,
    minMxn: 6499,
    maxMxn: 13999,
    category: 'Hogar',
  },

  // Movilidad & Vehículos
  {
    keyword: 'motocicleta',
    aliases: ['moto', 'italika', 'yamaha', 'honda moto'],
    displayName: 'Motocicleta',
    estimatedMxn: 39999,
    minMxn: 24999,
    maxMxn: 75000,
    category: 'Vehículo',
  },
  {
    keyword: 'scooter electrico',
    aliases: ['patin electrico', 'scooter'],
    displayName: 'Scooter Eléctrico',
    estimatedMxn: 8999,
    minMxn: 5999,
    maxMxn: 15999,
    category: 'Vehículo',
  },
  {
    keyword: 'bicicleta',
    aliases: ['bici'],
    displayName: 'Bicicleta',
    estimatedMxn: 7500,
    minMxn: 3999,
    maxMxn: 18000,
    category: 'Vehículo',
  },
  {
    keyword: 'enganche auto',
    aliases: ['auto', 'carro', 'coche', 'camioneta'],
    displayName: 'Enganche / Compra de Auto',
    estimatedMxn: 85000,
    minMxn: 50000,
    maxMxn: 320000,
    category: 'Vehículo',
  },

  // Moda, Viajes, Educación, Emergencia
  {
    keyword: 'tenis',
    aliases: ['nike', 'jordan', 'adidas', 'sneakers', 'zapatos'],
    displayName: 'Tenis Deportivos / Sneakers',
    estimatedMxn: 2999,
    minMxn: 1599,
    maxMxn: 5499,
    category: 'Producto',
  },
  {
    keyword: 'perfume',
    aliases: ['locion', 'fragancia'],
    displayName: 'Perfume Original',
    estimatedMxn: 2499,
    minMxn: 1399,
    maxMxn: 4299,
    category: 'Producto',
  },
  {
    keyword: 'viaje a japon',
    aliases: ['japon', 'tokio'],
    displayName: 'Viaje a Japón',
    estimatedMxn: 55000,
    minMxn: 42000,
    maxMxn: 80000,
    category: 'Viaje',
  },
  {
    keyword: 'viaje a europa',
    aliases: ['europa', 'madrid', 'paris'],
    displayName: 'Viaje a Europa',
    estimatedMxn: 48000,
    minMxn: 35000,
    maxMxn: 75000,
    category: 'Viaje',
  },
  {
    keyword: 'viaje a cancun',
    aliases: ['cancun', 'riviera maya', 'playa', 'vacaciones'],
    displayName: 'Viaje a la Playa / Cancún',
    estimatedMxn: 16500,
    minMxn: 9500,
    maxMxn: 28000,
    category: 'Viaje',
  },
  {
    keyword: 'viaje',
    aliases: ['vuelo', 'boleto de avion'],
    displayName: 'Viaje / Escapada',
    estimatedMxn: 14000,
    minMxn: 6000,
    maxMxn: 30000,
    category: 'Viaje',
  },
  {
    keyword: 'fondo de emergencia',
    aliases: ['emergencia', 'colchon financiero'],
    displayName: 'Fondo de Emergencia',
    estimatedMxn: 20000,
    minMxn: 10000,
    maxMxn: 60000,
    category: 'Emergencia',
  },
  {
    keyword: 'curso',
    aliases: ['diplomado', 'certificacion', 'maestria', 'universidad'],
    displayName: 'Curso / Educación',
    estimatedMxn: 9500,
    minMxn: 2500,
    maxMxn: 35000,
    category: 'Educación',
  },
  {
    keyword: 'guitarra',
    aliases: ['teclado musical', 'piano', 'instrumento'],
    displayName: 'Instrumento Musical',
    estimatedMxn: 6500,
    minMxn: 2999,
    maxMxn: 15000,
    category: 'Producto',
  },
  {
    keyword: 'gimnasio',
    aliases: ['mancuernas', 'caminadora', 'bici estatica'],
    displayName: 'Equipo de Ejercicio / Gimnasio',
    estimatedMxn: 6999,
    minMxn: 2500,
    maxMxn: 16000,
    category: 'Producto',
  },
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function tokenize(value: string): string[] {
  return normalizeText(value)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export async function loadCustomProductPrices(): Promise<ProductPriceResult[]> {
  try {
    const raw = await AsyncStorage.getItem(CUSTOM_PRICES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.displayName === 'string' &&
        typeof item.estimatedMxn === 'number' &&
        item.estimatedMxn > 0
    );
  } catch {
    return [];
  }
}

export async function saveCustomProductPrice(
  name: string,
  priceMxn: number,
  category?: GoalCategory
): Promise<void> {
  const clean = name.trim();
  if (!clean || !Number.isFinite(priceMxn) || priceMxn <= 0) return;

  try {
    const existing = await loadCustomProductPrices();
    const norm = normalizeText(clean);
    const filtered = existing.filter((p) => normalizeText(p.displayName) !== norm);
    const entry: ProductPriceResult = {
      displayName: clean,
      estimatedMxn: Math.round(priceMxn),
      minMxn: Math.round(priceMxn * 0.9),
      maxMxn: Math.round(priceMxn * 1.1),
      category: category ?? inferGoalCategory(clean),
      source: 'custom',
    };
    await AsyncStorage.setItem(
      CUSTOM_PRICES_KEY,
      JSON.stringify([entry, ...filtered].slice(0, 40))
    );
  } catch (error) {
    console.error('Error saving custom product price:', error);
  }
}

function scoreEntry(queryNorm: string, queryTokens: string[], phrases: string[]): number {
  let best = 0;

  for (const phrase of phrases) {
    const normPhrase = normalizeText(phrase);
    if (!normPhrase) continue;

    if (queryNorm === normPhrase) return 100;
    if (queryNorm.includes(normPhrase)) {
      best = Math.max(best, 80 + normPhrase.length * 0.25);
    } else if (normPhrase.includes(queryNorm) && queryNorm.length >= 3) {
      best = Math.max(best, 70);
    }

    if (queryTokens.length > 0) {
      const phraseTokens = tokenize(normPhrase);
      if (phraseTokens.length === 0) continue;
      const matches = queryTokens.filter((qt) =>
        phraseTokens.some((pt) => pt === qt || (qt.length >= 3 && pt.startsWith(qt)))
      ).length;
      if (matches > 0) {
        const ratio = matches / Math.max(phraseTokens.length, queryTokens.length);
        best = Math.max(best, matches * 22 + ratio * 35);
      }
    }
  }

  return best;
}

export async function searchProductPrices(
  query: string,
  maxResults = 6
): Promise<ProductPriceResult[]> {
  const queryNorm = normalizeText(query);
  const queryTokens = tokenize(query);

  const customPrices = await loadCustomProductPrices();
  if (!queryNorm) {
    return [
      ...customPrices,
      ...EXPANDED_PRODUCT_CATALOG.slice(0, maxResults).map((item) => ({
        displayName: item.displayName,
        estimatedMxn: item.estimatedMxn,
        minMxn: item.minMxn,
        maxMxn: item.maxMxn,
        category: item.category,
        source: 'catalog' as const,
        alternativeHint: item.alternativeHint,
      })),
    ].slice(0, maxResults);
  }

  const scored: { item: ProductPriceResult; score: number }[] = [];

  for (const custom of customPrices) {
    const score = scoreEntry(queryNorm, queryTokens, [custom.displayName]);
    if (score >= 28) {
      scored.push({ item: custom, score: score + 10 });
    }
  }

  for (const entry of EXPANDED_PRODUCT_CATALOG) {
    const phrases = [entry.keyword, entry.displayName, ...(entry.aliases ?? [])];
    const score = scoreEntry(queryNorm, queryTokens, phrases);
    if (score >= 28) {
      scored.push({
        item: {
          displayName: entry.displayName,
          estimatedMxn: entry.estimatedMxn,
          minMxn: entry.minMxn,
          maxMxn: entry.maxMxn,
          category: entry.category,
          source: 'catalog',
          alternativeHint: entry.alternativeHint,
        },
        score,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  const seenNames = new Set<string>();
  const unique: ProductPriceResult[] = [];
  for (const s of scored) {
    const key = normalizeText(s.item.displayName);
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    unique.push(s.item);
    if (unique.length >= maxResults) break;
  }

  return unique;
}

export async function findBestProductPrice(
  query: string
): Promise<ProductPriceResult | null> {
  const results = await searchProductPrices(query, 1);
  return results[0] ?? null;
}

export async function openStorePriceSearch(
  productName: string,
  store: 'google' | 'mercadolibre' = 'google'
): Promise<void> {
  const clean = productName.trim() || 'producto';
  const encoded = encodeURIComponent(
    store === 'google' ? `${clean} precio mexico` : clean
  );
  const url =
    store === 'mercadolibre'
      ? `https://listado.mercadolibre.com.mx/${encodeURIComponent(clean.replace(/\s+/g, '-'))}`
      : `https://www.google.com/search?tbm=shop&q=${encoded}`;

  await WebBrowser.openBrowserAsync(url);
}
