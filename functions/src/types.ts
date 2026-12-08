export type Currency = 'MXN' | 'USD';

export interface Business {
  id: string;
  nombre: string;
  createdAt: string;
  updatedAt?: string;
}

export interface UserProfile {
  activeBusinessId: string;
  migratedFrom?: 'v1';
  createdAt?: string;
  updatedAt?: string;
}

export interface VitrinaConfig {
  activa: boolean;
  slug?: string;
  whatsapp?: string;
  mensajePlantilla?: string;
}

export interface AppSettings {
  businessName: string;
  displayCurrency: Currency;
  exchangeRate: number;
  inventoryViewMode?: 'grouped' | 'list';
  defaultMinStock: number;
  timeZone: string;
  vitrina?: VitrinaConfig;
}

export interface Category {
  id: string;
  nombre: string;
  archived: boolean;
  createdAt: string;
}

export interface Product {
  id: string;
  nombre: string;
  categoriaId: string;
  descripcion?: string;
  sku?: string;
  precioSugerido?: number;
  stockMinimo: number;
  imagen?: string;
  archivado: boolean;
  createdAt: string;
  stockDisponible?: number;
}

export interface ExpenseItem {
  id: string;
  nombre: string;
  montoMXN: number;
}

export interface PurchaseBatch {
  id: string;
  productoId: string;
  cantidadComprada: number;
  cantidadDisponible: number;
  costoProductoUnitarioMXN: number;
  costoProductosMXN: number;
  gastosDeCompra: ExpenseItem[];
  costoTotalMXN: number;
  costoUnitarioRealMXN: number;
  fecha: string;
  proveedor?: string;
  notas?: string;
  esInventarioInicial: boolean;
  locked: boolean;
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
  id: string;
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
  fecha: string;
  metodoAsignacion: 'FIFO' | 'MANUAL';
  estado: 'confirmada' | 'cancelada';
  notas?: string;
  createdAt: string;
}

export interface OperatingExpense {
  id: string;
  concepto: string;
  categoria: string;
  montoMXN: number;
  fecha: string;
  esRecurrente: boolean;
  notas?: string;
  createdAt: string;
}

export interface InventoryAdjustment {
  id: string;
  productoId: string;
  loteId: string;
  cantidad: number;
  tipoMotivo: string;
  costoUnitarioSnapshotMXN: number;
  perdidaTotalMXN: number;
  fecha: string;
  notas?: string;
  createdAt: string;
}

export interface AgentApiKeyRecord {
  id: string;
  name: string;
  prefix: string;
  tokenHash: string;
  businessId: string;
  active: boolean;
  createdAt: string;
  lastUsedAt?: string;
}

export interface ApiKeyIndexDoc {
  uid: string;
  keyId: string;
  businessId: string;
  active: boolean;
  createdAt: string;
}

export interface BusinessRawData {
  business: Business;
  settings: Partial<AppSettings>;
  categories: Category[];
  products: Product[];
  batches: PurchaseBatch[];
  sales: Sale[];
  expenses: OperatingExpense[];
  adjustments: InventoryAdjustment[];
}
