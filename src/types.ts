export type Currency = 'MXN' | 'USD';

/**
 * Un negocio (tenant) dentro de una cuenta de usuario.
 * Vive en: users/{uid}/businesses/{businessId}
 */
export interface Business {
  id: string;
  nombre: string;
  createdAt: string;
  updatedAt?: string;
}

/**
 * Perfil del usuario. Vive en: users/{uid}/profile/main
 */
export interface UserProfile {
  activeBusinessId: string;
  /** Marca de migración desde el esquema v1 (colecciones planas en users/{uid}/...) */
  migratedFrom?: 'v1';
  createdAt?: string;
  updatedAt?: string;
}

export type ChartType = 'barras' | 'area' | 'apiladas' | 'flujo';

export interface MetricColors {
  ingreso: string;
  gasto: string;
  ganancia: string;
}

export interface ChartConfig {
  showIngresos: boolean;
  showGastos: boolean;
  showGanancia: boolean;
  showValues: boolean;
  showGrid: boolean;
}

export interface AppSettings {
  businessName: string;
  displayCurrency: Currency;
  exchangeRate: number; // 1 USD = X MXN
  inventoryViewMode: 'grouped' | 'list';
  defaultMinStock: number;
  timeZone: string;
  primaryColor?: string;
  backgroundColor?: string;
  /** Colores personalizables para Ingresos, Gastos y Ganancia */
  metricColors?: MetricColors;
  /** Tipo de gráfica preferido (admite valores legacy 'lineas'/'puntos'/'radial' al leer) */
  chartType?: ChartType | 'lineas' | 'puntos' | 'radial';
  /** Opciones de visualización en gráficas (series visibles, valores, cuadrícula) */
  chartConfig?: ChartConfig;
  /** Canales de venta personalizados del negocio (ej. WhatsApp, Instagram, Tienda) */
  salesChannels?: string[];
  /** Configuración de la vitrina virtual pública (embed en settings/config) */
  vitrina?: VitrinaConfig;
}

/** Avatar de la vitrina (preset Lottie + nombre + color de marca) */
export interface VitrinaAvatar {
  preset: string;
  nombre: string;
  color: string;
  saludo?: string;
}

/** Configuración de la vitrina virtual de un negocio (embed en settings/config) */
export interface VitrinaConfig {
  activa: boolean;
  slug?: string;
  whatsapp?: string;
  mensajePlantilla?: string;
  avatar?: VitrinaAvatar;
  productosDestacados?: string[];
}

/** Índice público desnormalizado en vitrinas/{slug} (lectura pública) */
export interface VitrinaIndex {
  uid: string;
  businessId: string;
  activa: boolean;
  nombreNegocio: string;
  whatsapp?: string;
  mensajePlantilla?: string;
  avatar?: VitrinaAvatar;
}

export interface Category {
  id: string;
  nombre: string;
  archived: boolean;
  createdAt: string;
}

export type ProductBadge = '🔥' | '💰' | '↗' | '⚠';

export interface Product {
  id: string;
  nombre: string;
  categoriaId: string;
  descripcion?: string;
  sku?: string;
  precioSugerido?: number; // In MXN
  stockMinimo: number;
  imagen?: string;
  archivado: boolean;
  createdAt: string;
  /** Stock total denormalizado (suma de cantidadDisponible de sus lotes) para la vitrina */
  stockDisponible?: number;
}

export interface ExpenseItem {
  id: string;
  nombre: string;
  montoMXN: number;
}

export interface PurchaseBatch {
  id: string; // e.g., "L-4928"
  productoId: string;
  cantidadComprada: number;
  cantidadDisponible: number;
  costoProductoUnitarioMXN: number;
  costoProductosMXN: number;
  gastosDeCompra: ExpenseItem[];
  costoTotalMXN: number;
  costoUnitarioRealMXN: number;
  fecha: string; // YYYY-MM-DD
  proveedor?: string;
  notas?: string;
  esInventarioInicial: boolean;
  locked: boolean; // locked once allocated in sales
  createdAt: string;
}

export interface BatchAllocation {
  loteId: string;
  cantidadTomada: number;
  costoUnitarioLoteSnapshotMXN: number;
}

export interface SaleExpenseItem {
  id: string;
  nombre: string;
  montoMXN: number;
}

export interface Sale {
  id: string; // e.g., "V-8942"
  productoId: string;
  cantidad: number;
  precioVentaUnitarioMXN: number;
  ingresoTotalMXN: number;
  asignacionesLotes: BatchAllocation[];
  costoUnidadesVendidasMXN: number;
  gastosDeVenta: SaleExpenseItem[];
  gastosDeVentaTotalMXN: number;
  gananciaVentaMXN: number;
  margenPorcentaje: number;
  fecha: string; // ISO string
  metodoAsignacion: 'FIFO' | 'MANUAL';
  estado: 'confirmada' | 'cancelada';
  /** Canal por donde se realizó la venta (opcional, definido por el usuario) */
  canalVenta?: string;
  /** Ubicación de la venta (detectada por GPS o escrita manualmente, opcional) */
  ubicacion?: string;
  notas?: string;
  createdAt: string;
}

export type ExpenseCategory =
  | 'renta'
  | 'servicios'
  | 'nomina'
  | 'mantenimiento'
  | 'insumos'
  | 'marketing'
  | 'otros';

export interface OperatingExpense {
  id: string;
  concepto: string;
  categoria: ExpenseCategory;
  montoMXN: number;
  fecha: string; // YYYY-MM-DD
  esRecurrente: boolean;
  notas?: string;
  createdAt: string;
}

export type AdjustmentReason = 'daño' | 'pérdida' | 'uso_personal' | 'regalo' | 'otro';

export interface InventoryAdjustment {
  id: string;
  productoId: string;
  loteId: string;
  cantidad: number;
  tipoMotivo: AdjustmentReason;
  costoUnitarioSnapshotMXN: number;
  perdidaTotalMXN: number;
  fecha: string;
  notas?: string;
  createdAt: string;
}

/** Llave de acceso de solo lectura para agentes IA (vive en users/{uid}/apiKeys/{id}) */
export interface AgentApiKey {
  id: string;
  name: string;
  prefix: string;
  /** Solo presente en llaves antiguas; las nuevas no almacenan el token en Firestore */
  token?: string;
  tokenHash: string;
  businessId: string; // 'all' o ID de un negocio específico
  active: boolean;
  createdAt: string;
  lastUsedAt?: string;
}

/** Configuración compartida de la API de lectura para agentes (users/{uid}/integrations/agentApi) */
export interface AgentApiConfig {
  endpointUrl?: string;
  updatedAt?: string;
}
