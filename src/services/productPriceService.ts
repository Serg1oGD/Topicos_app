import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import { levenshtein } from './assistant/text';
import {
  parseTraitSearchConstraints,
  ProductTier,
  PRODUCT_TRAITS_MAP,
  scoreTraitsMatch,
} from './productTraits';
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
  assetType?: 'product' | 'crypto' | 'stock' | 'fx';
  alternativeHint?: string;
}

export interface ProductPriceResult {
  displayName: string;
  estimatedMxn: number;
  minMxn: number;
  maxMxn: number;
  category: GoalCategory;
  source: 'custom' | 'catalog' | 'live';
  assetType?: 'product' | 'crypto' | 'stock' | 'fx';
  alternativeHint?: string;
  specsSummary?: string;
  tier?: ProductTier;
  matchedTraits?: string[];
  url?: string;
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
    keyword: 'galaxy s24',
    aliases: ['samsung s24', 's24'],
    displayName: 'Samsung Galaxy S24',
    estimatedMxn: 16999,
    minMxn: 13999,
    maxMxn: 21999,
    category: 'Tecnología',
  },
  {
    keyword: 'galaxy a55',
    aliases: ['samsung a55', 'a55', 'galaxy a56'],
    displayName: 'Samsung Galaxy A55 / A56',
    estimatedMxn: 8499,
    minMxn: 6999,
    maxMxn: 9999,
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
    keyword: 'motorola edge',
    aliases: ['motorola', 'moto g'],
    displayName: 'Smartphone Motorola',
    estimatedMxn: 7999,
    minMxn: 3999,
    maxMxn: 15999,
    category: 'Tecnología',
  },
  {
    keyword: 'redmi note',
    aliases: ['redmi note 13', 'redmi note 14', 'poco x6', 'poco x7'],
    displayName: 'Xiaomi Redmi Note / POCO',
    estimatedMxn: 6499,
    minMxn: 4299,
    maxMxn: 8999,
    category: 'Tecnología',
  },
  {
    keyword: 'xiaomi',
    aliases: ['redmi', 'poco', 'xiaomi 14', 'xiaomi 15'],
    displayName: 'Smartphone Xiaomi / Redmi',
    estimatedMxn: 9999,
    minMxn: 4999,
    maxMxn: 19999,
    category: 'Tecnología',
  },
  {
    keyword: 'pixel',
    aliases: ['google pixel', 'pixel 9', 'pixel 8'],
    displayName: 'Google Pixel',
    estimatedMxn: 18999,
    minMxn: 13999,
    maxMxn: 24999,
    category: 'Tecnología',
  },
  {
    keyword: 'nothing phone',
    aliases: ['nothing'],
    displayName: 'Nothing Phone',
    estimatedMxn: 11999,
    minMxn: 8499,
    maxMxn: 15999,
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

  // Cómputo, Tablets & Componentes PC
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
    aliases: ['macbook air m3', 'macbook air m4'],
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
    keyword: 'ipad mini',
    displayName: 'iPad mini',
    estimatedMxn: 11999,
    minMxn: 10499,
    maxMxn: 14999,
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
    keyword: 'kindle',
    aliases: ['e-reader', 'lector electronico'],
    displayName: 'Amazon Kindle',
    estimatedMxn: 2999,
    minMxn: 2199,
    maxMxn: 4999,
    category: 'Tecnología',
  },
  {
    keyword: 'tablet',
    aliases: ['galaxy tab', 'xiaomi pad'],
    displayName: 'Tablet',
    estimatedMxn: 7999,
    minMxn: 3999,
    maxMxn: 14999,
    category: 'Tecnología',
  },
  {
    keyword: 'laptop gamer',
    aliases: ['notebook gamer', 'asus rog', 'lenovo legion', 'hp victus', 'acer nitro'],
    displayName: 'Laptop Gamer',
    estimatedMxn: 24999,
    minMxn: 17999,
    maxMxn: 38999,
    category: 'Tecnología',
  },
  {
    keyword: 'laptop',
    aliases: [
      'computadora portatil',
      'notebook',
      'thinkpad',
      'ideapad',
      'vivobook',
      'hp pavilion',
      'dell',
      'lenovo',
      'asus',
    ],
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
    keyword: 'tarjeta grafica',
    aliases: ['rtx 4060', 'rtx 4070', 'rtx 5070', 'gpu', 'nvidia rtx'],
    displayName: 'Tarjeta Gráfica (GPU)',
    estimatedMxn: 11999,
    minMxn: 6499,
    maxMxn: 24999,
    category: 'Tecnología',
  },
  {
    keyword: 'teclado mecanico',
    aliases: ['teclado gamer', 'keychron', 'teclado'],
    displayName: 'Teclado Mecánico',
    estimatedMxn: 1899,
    minMxn: 799,
    maxMxn: 3999,
    category: 'Tecnología',
  },
  {
    keyword: 'mouse gamer',
    aliases: ['mouse logitech', 'raton gamer'],
    displayName: 'Mouse Gamer / Ergonómico',
    estimatedMxn: 1299,
    minMxn: 599,
    maxMxn: 2999,
    category: 'Tecnología',
  },
  {
    keyword: 'ssd',
    aliases: ['disco duro', 'nvme', 'memoria ram'],
    displayName: 'SSD / Almacenamiento NVMe',
    estimatedMxn: 1799,
    minMxn: 899,
    maxMxn: 3999,
    category: 'Tecnología',
  },
  {
    keyword: 'monitor gamer',
    aliases: ['monitor 4k', 'monitor', 'monitor curvo'],
    displayName: 'Monitor',
    estimatedMxn: 5499,
    minMxn: 2999,
    maxMxn: 11999,
    category: 'Tecnología',
  },
  {
    keyword: 'impresora',
    aliases: ['ecotank', 'epson', 'multifuncional'],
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
    aliases: ['sony xm5', 'bose', 'headset', 'diadema', 'buds'],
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
    aliases: ['smartwatch', 'reloj inteligente', 'galaxy watch', 'garmin'],
    displayName: 'Smartwatch / Apple Watch',
    estimatedMxn: 8999,
    minMxn: 3999,
    maxMxn: 11499,
    category: 'Tecnología',
  },
  {
    keyword: 'reloj',
    aliases: ['casio', 'seiko', 'tissot', 'citizen'],
    displayName: 'Reloj de Pulsera',
    estimatedMxn: 3999,
    minMxn: 1299,
    maxMxn: 12999,
    category: 'Producto',
  },
  {
    keyword: 'bocina',
    aliases: ['jbl', 'alexa', 'echo dot', 'sonos', 'partybox'],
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
    aliases: ['ps5', 'play 5', 'ps5 slim'],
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
    keyword: 'control',
    aliases: ['dualsense', 'control xbox', 'control ps5', 'joycon'],
    displayName: 'Control de Consola',
    estimatedMxn: 1599,
    minMxn: 1199,
    maxMxn: 2199,
    category: 'Tecnología',
  },
  {
    keyword: 'steam deck',
    aliases: ['rog ally', 'legion go'],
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
    aliases: ['tv', 'pantalla', 'television', 'lg oled', 'qled', 'roku tv'],
    displayName: 'Smart TV 55 pulgadas',
    estimatedMxn: 9499,
    minMxn: 6499,
    maxMxn: 17999,
    category: 'Hogar',
  },
  {
    keyword: 'barra de sonido',
    aliases: ['soundbar'],
    displayName: 'Barra de Sonido',
    estimatedMxn: 4499,
    minMxn: 2299,
    maxMxn: 8999,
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
    aliases: ['canon', 'sony alpha', 'nikon', 'gopro', 'insta360'],
    displayName: 'Cámara Fotográfica / Acción',
    estimatedMxn: 14999,
    minMxn: 7999,
    maxMxn: 29999,
    category: 'Tecnología',
  },
  {
    keyword: 'drone',
    aliases: ['dji', 'dron'],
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
    aliases: ['horno', 'parrilla de induccion'],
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
    keyword: 'licuadora',
    aliases: ['ninja', 'nutribullet', 'procesador de alimentos'],
    displayName: 'Licuadora / Extractor Ninja',
    estimatedMxn: 2799,
    minMxn: 1299,
    maxMxn: 4999,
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
    aliases: ['nespresso', 'espresso', 'dolce gusto'],
    displayName: 'Cafetera Espresso',
    estimatedMxn: 3899,
    minMxn: 1699,
    maxMxn: 8999,
    category: 'Hogar',
  },
  {
    keyword: 'aspiradora robot',
    aliases: ['roomba', 'aspiradora', 'dyson'],
    displayName: 'Aspiradora Robot / Inalámbrica',
    estimatedMxn: 5499,
    minMxn: 2999,
    maxMxn: 13999,
    category: 'Hogar',
  },
  {
    keyword: 'purificador de aire',
    aliases: ['humidificador', 'ventilador'],
    displayName: 'Purificador de Aire / Ventilador',
    estimatedMxn: 3299,
    minMxn: 1499,
    maxMxn: 6499,
    category: 'Hogar',
  },
  {
    keyword: 'colchon',
    aliases: ['cama', 'recamara', 'luuna', 'sognare'],
    displayName: 'Colchón Matrimonial / Queen',
    estimatedMxn: 8499,
    minMxn: 4999,
    maxMxn: 15999,
    category: 'Hogar',
  },
  {
    keyword: 'sala',
    aliases: ['sofa', 'sillon', 'comedor'],
    displayName: 'Sala / Sofá / Comedor',
    estimatedMxn: 12999,
    minMxn: 7999,
    maxMxn: 24999,
    category: 'Hogar',
  },
  {
    keyword: 'escritorio',
    aliases: ['escritorio elevable', 'standing desk'],
    displayName: 'Escritorio',
    estimatedMxn: 3299,
    minMxn: 1799,
    maxMxn: 7999,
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
  {
    keyword: 'taladro',
    aliases: ['herramientas', 'dewalt', 'makita', 'bosch'],
    displayName: 'Kit de Taladro / Herramientas',
    estimatedMxn: 3499,
    minMxn: 1699,
    maxMxn: 6999,
    category: 'Hogar',
  },

  // Movilidad & Vehículos
  {
    keyword: 'motocicleta',
    aliases: ['moto', 'italika', 'yamaha', 'honda moto', 'vento'],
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
    keyword: 'bicicleta electrica',
    aliases: ['ebike', 'bici electrica'],
    displayName: 'Bicicleta Eléctrica',
    estimatedMxn: 16999,
    minMxn: 11999,
    maxMxn: 28999,
    category: 'Vehículo',
  },
  {
    keyword: 'bicicleta',
    aliases: ['bici', 'bici de montana', 'bici ruta'],
    displayName: 'Bicicleta',
    estimatedMxn: 7500,
    minMxn: 3999,
    maxMxn: 18000,
    category: 'Vehículo',
  },
  {
    keyword: 'llantas',
    aliases: ['neumaticos'],
    displayName: 'Juego de Llantas para Auto',
    estimatedMxn: 7800,
    minMxn: 4800,
    maxMxn: 14000,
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

  // Moda, Viajes, Educación, Emergencia, Deporte
  {
    keyword: 'tenis',
    aliases: ['nike', 'jordan', 'adidas', 'sneakers', 'zapatos', 'new balance'],
    displayName: 'Tenis Deportivos / Sneakers',
    estimatedMxn: 2999,
    minMxn: 1599,
    maxMxn: 5499,
    category: 'Producto',
  },
  {
    keyword: 'mochila',
    aliases: ['maleta', 'equipaje'],
    displayName: 'Maleta de Viaje / Mochila',
    estimatedMxn: 2199,
    minMxn: 999,
    maxMxn: 4999,
    category: 'Viaje',
  },
  {
    keyword: 'lentes de sol',
    aliases: ['ray ban', 'gafas', 'lentes'],
    displayName: 'Lentes de Sol / Oftálmicos',
    estimatedMxn: 3199,
    minMxn: 1499,
    maxMxn: 5999,
    category: 'Producto',
  },
  {
    keyword: 'perfume',
    aliases: ['locion', 'fragancia', 'dior', 'chanel'],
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
    aliases: ['cancun', 'riviera maya', 'playa', 'vacaciones', 'los cabos', 'vallarta'],
    displayName: 'Viaje a la Playa / Cancún',
    estimatedMxn: 16500,
    minMxn: 9500,
    maxMxn: 28000,
    category: 'Viaje',
  },
  {
    keyword: 'viaje',
    aliases: ['vuelo', 'boleto de avion', 'hotel'],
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
    aliases: ['diplomado', 'certificacion', 'maestria', 'universidad', 'ingles'],
    displayName: 'Curso / Educación',
    estimatedMxn: 9500,
    minMxn: 2500,
    maxMxn: 35000,
    category: 'Educación',
  },
  {
    keyword: 'guitarra',
    aliases: ['teclado musical', 'piano', 'instrumento', 'bajo'],
    displayName: 'Instrumento Musical',
    estimatedMxn: 6500,
    minMxn: 2999,
    maxMxn: 15000,
    category: 'Producto',
  },
  {
    keyword: 'gimnasio',
    aliases: ['mancuernas', 'caminadora', 'bici estatica', 'pesas'],
    displayName: 'Equipo de Ejercicio / Gimnasio',
    estimatedMxn: 6999,
    minMxn: 2500,
    maxMxn: 16000,
    category: 'Producto',
  },
  {
    keyword: 'proteina whey',
    aliases: ['proteina', 'suplemento', 'creatina'],
    displayName: 'Proteína Whey / Suplementos',
    estimatedMxn: 1299,
    minMxn: 699,
    maxMxn: 2199,
    category: 'Producto',
  },
  {
    keyword: 'moto italika',
    aliases: ['italika 125', 'italika ft150', 'motoneta'],
    displayName: 'Motocicleta Italika / Urbana',
    estimatedMxn: 28999,
    minMxn: 19999,
    maxMxn: 42999,
    category: 'Vehículo',
  },
  // Criptomonedas, Divisas y Activos de Inversión (referencia MXN)
  {
    keyword: 'bitcoin',
    aliases: ['btc', 'satoshi'],
    displayName: 'Bitcoin (BTC)',
    estimatedMxn: 1850000,
    minMxn: 1700000,
    maxMxn: 2050000,
    category: 'Otro',
    assetType: 'crypto',
    alternativeHint: 'puedes invertir fracciones desde $100 MXN (satoshis)',
  },
  {
    keyword: 'ethereum',
    aliases: ['eth', 'ether'],
    displayName: 'Ethereum (ETH)',
    estimatedMxn: 64000,
    minMxn: 55000,
    maxMxn: 75000,
    category: 'Otro',
    assetType: 'crypto',
  },
  {
    keyword: 'solana',
    aliases: ['sol'],
    displayName: 'Solana (SOL)',
    estimatedMxn: 3600,
    minMxn: 2800,
    maxMxn: 4600,
    category: 'Otro',
    assetType: 'crypto',
  },
  {
    keyword: 'xrp',
    aliases: ['ripple'],
    displayName: 'XRP (Ripple)',
    estimatedMxn: 45,
    minMxn: 35,
    maxMxn: 60,
    category: 'Otro',
    assetType: 'crypto',
  },
  {
    keyword: 'dolar',
    aliases: ['usd', 'dolar hoy', 'tipo de cambio', 'dolares'],
    displayName: 'Dólar Estadounidense (USD)',
    estimatedMxn: 19.5,
    minMxn: 18.0,
    maxMxn: 21.0,
    category: 'Otro',
    assetType: 'fx',
  },
  {
    keyword: 'euro',
    aliases: ['eur'],
    displayName: 'Euro (EUR)',
    estimatedMxn: 21.0,
    minMxn: 19.5,
    maxMxn: 22.8,
    category: 'Otro',
    assetType: 'fx',
  },
  {
    keyword: 'sp500',
    aliases: ['s&p 500', 'voo', 'ivvpeso', 'etf sp500'],
    displayName: 'ETF S&P 500 (VOO / IVVPESO)',
    estimatedMxn: 10500,
    minMxn: 110,
    maxMxn: 11500,
    category: 'Otro',
    assetType: 'stock',
    alternativeHint: 'IVVPESO cotiza cerca de $115 MXN por título en la BMV/SIC',
  },
  {
    keyword: 'accion apple',
    aliases: ['aapl', 'acciones apple', 'apple stock'],
    displayName: 'Acción Apple (AAPL)',
    estimatedMxn: 4500,
    minMxn: 3900,
    maxMxn: 5000,
    category: 'Otro',
    assetType: 'stock',
  },
  {
    keyword: 'accion nvidia',
    aliases: ['nvda', 'nvidia', 'acciones nvidia'],
    displayName: 'Acción NVIDIA (NVDA)',
    estimatedMxn: 2700,
    minMxn: 2200,
    maxMxn: 3400,
    category: 'Otro',
    assetType: 'stock',
  },
  {
    keyword: 'accion tesla',
    aliases: ['tsla', 'tesla stock', 'acciones tesla'],
    displayName: 'Acción Tesla (TSLA)',
    estimatedMxn: 5800,
    minMxn: 4200,
    maxMxn: 7500,
    category: 'Otro',
    assetType: 'stock',
  },
  {
    keyword: 'cetes',
    aliases: ['cetes 28', 'cetesdirecto', 'bonddia'],
    displayName: 'CETES (Inversión mínima Cetesdirecto)',
    estimatedMxn: 100,
    minMxn: 100,
    maxMxn: 10000,
    category: 'Otro',
    assetType: 'stock',
    alternativeHint: 'puedes empezar desde $100 MXN sin comisiones en Cetesdirecto',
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
        phraseTokens.some(
          (pt) =>
            pt === qt ||
            (qt.length >= 3 && pt.startsWith(qt)) ||
            (qt.length >= 5 && pt.length >= 5 && levenshtein(qt, pt) <= 1)
        )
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
  const constraints = parseTraitSearchConstraints(query);

  const customPrices = await loadCustomProductPrices();
  if (!queryNorm) {
    return [
      ...customPrices,
      ...EXPANDED_PRODUCT_CATALOG.slice(0, maxResults).map((item) => {
        const traitMeta = PRODUCT_TRAITS_MAP[item.keyword];
        return {
          displayName: item.displayName,
          estimatedMxn: item.estimatedMxn,
          minMxn: item.minMxn,
          maxMxn: item.maxMxn,
          category: item.category,
          source: 'catalog' as const,
          specsSummary: traitMeta?.specsSummary,
          tier: traitMeta?.tier,
          alternativeHint: item.alternativeHint,
        };
      }),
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
    const nameScore = scoreEntry(queryNorm, queryTokens, phrases);
    const { traitScore, matchedTraits, meta } = scoreTraitsMatch(
      entry.keyword,
      entry.estimatedMxn,
      constraints
    );
    const totalScore = nameScore + traitScore;
    const hasMatch = nameScore >= 26 || traitScore >= 18;

    if (hasMatch && totalScore >= 22) {
      scored.push({
        item: {
          displayName: entry.displayName,
          estimatedMxn: entry.estimatedMxn,
          minMxn: entry.minMxn,
          maxMxn: entry.maxMxn,
          category: entry.category,
          source: 'catalog',
          assetType: entry.assetType ?? 'product',
          specsSummary: meta?.specsSummary,
          tier: meta?.tier,
          matchedTraits: matchedTraits.length > 0 ? matchedTraits : undefined,
          alternativeHint: entry.alternativeHint,
        },
        score: totalScore,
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

interface MercadoLibreItem {
  title?: string;
  price?: number;
  currency_id?: string;
  permalink?: string;
}

/**
 * Consulta precios reales en Mercado Libre México (MLM) cuando el entorno permite
 * acceso a la API pública; si falla o hay timeout, regresa [] para usar el catálogo local.
 */
export async function searchLiveProductPrices(
  query: string,
  maxResults = 4
): Promise<ProductPriceResult[]> {
  const cleanTokens = tokenize(query);
  const cleanQuery = (cleanTokens.length > 0 ? cleanTokens.join(' ') : query).trim();
  if (cleanQuery.length < 2) return [];

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3500);

  try {
    const url = `https://api.mercadolibre.com/sites/MLM/search?q=${encodeURIComponent(
      cleanQuery
    )}&limit=${Math.min(10, Math.max(4, maxResults * 2))}`;

    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];

    const data = (await res.json()) as { results?: MercadoLibreItem[] };
    const items = Array.isArray(data?.results) ? data.results : [];

    const valid = items.filter(
      (it) =>
        typeof it?.title === 'string' &&
        it.title.trim().length > 0 &&
        typeof it?.price === 'number' &&
        Number.isFinite(it.price) &&
        it.price > 0 &&
        (!it.currency_id || it.currency_id === 'MXN')
    );

    if (valid.length === 0) return [];

    const prices = valid.map((v) => v.price as number);
    const minObserved = Math.round(Math.min(...prices));
    const maxObserved = Math.round(Math.max(...prices));

    const seen = new Set<string>();
    const results: ProductPriceResult[] = [];
    for (const item of valid) {
      const title = (item.title as string).trim();
      const key = normalizeText(title);
      if (seen.has(key)) continue;
      seen.add(key);

      const price = Math.round(item.price as number);
      results.push({
        displayName: title.length > 64 ? `${title.slice(0, 61)}...` : title,
        estimatedMxn: price,
        minMxn: Math.min(price, minObserved),
        maxMxn: Math.max(price, maxObserved),
        category: inferGoalCategory(`${cleanQuery} ${title}`),
        source: 'live',
        url: typeof item.permalink === 'string' ? item.permalink : undefined,
      });
      if (results.length >= maxResults) break;
    }

    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

const CRYPTO_QUERY_MAP: { id: string; label: string; aliases: string[] }[] = [
  { id: 'bitcoin', label: 'Bitcoin (BTC)', aliases: ['bitcoin', 'btc'] },
  { id: 'ethereum', label: 'Ethereum (ETH)', aliases: ['ethereum', 'eth', 'ether'] },
  { id: 'solana', label: 'Solana (SOL)', aliases: ['solana', 'sol'] },
  { id: 'ripple', label: 'XRP (Ripple)', aliases: ['xrp', 'ripple'] },
  { id: 'dogecoin', label: 'Dogecoin (DOGE)', aliases: ['dogecoin', 'doge'] },
  { id: 'cardano', label: 'Cardano (ADA)', aliases: ['cardano', 'ada'] },
];

async function searchLiveCryptoAndFx(query: string): Promise<ProductPriceResult[]> {
  const norm = normalizeText(query);
  if (!norm) return [];

  const matchedCryptos = CRYPTO_QUERY_MAP.filter((c) =>
    c.aliases.some((alias) => new RegExp(`\\b${alias}\\b`, 'i').test(norm))
  );
  const wantsUsd = /\b(dolar|dolares|usd|tipo de cambio)\b/i.test(norm);
  const wantsEur = /\b(euro|euros|eur)\b/i.test(norm);

  if (matchedCryptos.length === 0 && !wantsUsd && !wantsEur) return [];

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3200);
  const results: ProductPriceResult[] = [];

  try {
    if (matchedCryptos.length > 0) {
      const ids = matchedCryptos.map((c) => c.id).join(',');
      const res = await fetch(
        `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=mxn,usd`,
        { signal: controller.signal, headers: { Accept: 'application/json' } }
      );
      if (res.ok) {
        const data = (await res.json()) as Record<string, { mxn?: number; usd?: number }>;
        for (const c of matchedCryptos) {
          const priceMxn = data[c.id]?.mxn;
          if (typeof priceMxn === 'number' && Number.isFinite(priceMxn) && priceMxn > 0) {
            const rounded = priceMxn >= 100 ? Math.round(priceMxn) : Math.round(priceMxn * 100) / 100;
            results.push({
              displayName: c.label,
              estimatedMxn: rounded,
              minMxn: Math.round(rounded * 0.96 * 100) / 100,
              maxMxn: Math.round(rounded * 1.04 * 100) / 100,
              category: 'Otro',
              source: 'live',
              assetType: 'crypto',
              url: `https://www.coingecko.com/es/monedas/${c.id}`,
            });
          }
        }
      }
    }

    if (wantsUsd || wantsEur) {
      const base = wantsEur && !wantsUsd ? 'EUR' : 'USD';
      const label = base === 'EUR' ? 'Euro (EUR)' : 'Dólar Estadounidense (USD)';
      const res = await fetch(
        `https://api.frankfurter.app/latest?from=${base}&to=MXN`,
        { signal: controller.signal, headers: { Accept: 'application/json' } }
      );
      if (res.ok) {
        const fx = (await res.json()) as { rates?: { MXN?: number } };
        const rate = fx?.rates?.MXN;
        if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0) {
          const rounded = Math.round(rate * 100) / 100;
          results.push({
            displayName: label,
            estimatedMxn: rounded,
            minMxn: rounded,
            maxMxn: rounded,
            category: 'Otro',
            source: 'live',
            assetType: 'fx',
          });
        }
      }
    }

    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Combina precios guardados por el usuario, resultados en vivo (MLM, cripto, FX) y catálogo ampliado.
 */
export async function searchProductPricesWithLive(
  query: string,
  maxResults = 8
): Promise<ProductPriceResult[]> {
  const [localResults, liveAssetResults, liveProductResults] = await Promise.all([
    searchProductPrices(query, maxResults),
    searchLiveCryptoAndFx(query),
    searchLiveProductPrices(query, Math.min(4, maxResults)),
  ]);

  const customResults = localResults.filter((item) => item.source === 'custom');
  const catalogResults = localResults.filter((item) => item.source === 'catalog');

  const combined = [
    ...customResults,
    ...liveAssetResults,
    ...liveProductResults,
    ...catalogResults,
  ];
  const seen = new Set<string>();
  const unique: ProductPriceResult[] = [];

  for (const item of combined) {
    const key = normalizeText(item.displayName);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
    if (unique.length >= maxResults) break;
  }

  return unique;
}

export async function findBestProductPriceWithLive(
  query: string
): Promise<ProductPriceResult | null> {
  const results = await searchProductPricesWithLive(query, 1);
  return results[0] ?? null;
}

export async function openStorePriceSearch(
  productName: string,
  store: 'google' | 'mercadolibre' | 'amazon' = 'google'
): Promise<void> {
  const clean = productName.trim() || 'producto';
  const encoded = encodeURIComponent(
    store === 'google' ? `${clean} precio mexico` : clean
  );
  const url =
    store === 'mercadolibre'
      ? `https://listado.mercadolibre.com.mx/${encodeURIComponent(clean.replace(/\s+/g, '-'))}`
      : store === 'amazon'
        ? `https://www.amazon.com.mx/s?k=${encoded}`
        : `https://www.google.com/search?tbm=shop&q=${encoded}`;

  await WebBrowser.openBrowserAsync(url);
}
