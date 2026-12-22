import { GoogleGenAI, Type, type Content, type FunctionDeclaration, type Part } from '@google/genai';
import type {
  AppSettings,
  ExpenseCategory,
  OperatingExpense,
  Product,
  PurchaseBatch,
  Sale,
} from '../types';
import {
  calculateFifoAllocation,
  computeFinancialTotals,
  getLocalDateKey,
  getProductTotalStock,
} from '../utils/calculations';

// Almacenamiento local de la API key de Gemini (nunca se sube a Firestore ni al repo)
const GEMINI_KEY_STORAGE = 'margen_gemini_api_key_v1';
const GEMINI_MODEL_STORAGE = 'margen_gemini_model_v1';

export const GEMINI_MODELS = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Recomendado)' },
  { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash' },
] as const;

export type GeminiModelId = (typeof GEMINI_MODELS)[number]['id'];

export function getGeminiApiKey(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(GEMINI_KEY_STORAGE)?.trim() || '';
}

export function setGeminiApiKey(key: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = key.trim();
  if (trimmed) {
    localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
  } else {
    localStorage.removeItem(GEMINI_KEY_STORAGE);
  }
}

export function getGeminiModel(): GeminiModelId {
  if (typeof window === 'undefined') return 'gemini-3.5-flash-lite';
  const saved = localStorage.getItem(GEMINI_MODEL_STORAGE);
  if (saved && GEMINI_MODELS.some((m) => m.id === saved)) {
    return saved as GeminiModelId;
  }
  return 'gemini-3.5-flash-lite';
}

export function setGeminiModel(model: GeminiModelId): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(GEMINI_MODEL_STORAGE, model);
}

// ============================================================================
// Tipos de bloques visuales estructurados (data 100% calculada en TypeScript)
// ============================================================================

export type PeriodPreset = 'hoy' | 'semana' | 'mes' | 'anio' | 'todo';

export interface KpiGridBlock {
  type: 'kpi_grid';
  title: string;
  subtitle: string;
  ingresosMXN: number;
  cogsMXN: number;
  gastosVentaMXN: number;
  gastosOperativosMXN: number;
  gananciaNetaMXN: number;
  margenNetoPct: number;
  numVentas: number;
  unidadesVendidas: number;
  ticketPromedioMXN: number;
}

export interface ChannelRow {
  canal: string;
  ventas: number;
  unidades: number;
  ingresosMXN: number;
  gananciaMXN: number;
  margenPct: number;
  participacionPct: number;
}

export interface ChannelsRankingBlock {
  type: 'channels_ranking';
  title: string;
  subtitle: string;
  totalIngresosMXN: number;
  totalGananciaMXN: number;
  rows: ChannelRow[];
}

export interface TopProductRow {
  productoId: string;
  nombre: string;
  unidades: number;
  ingresosMXN: number;
  gananciaMXN: number;
  margenPct: number;
  stockActual: number;
}

export interface TopProductsBlock {
  type: 'top_products';
  title: string;
  subtitle: string;
  metric: 'ganancia' | 'ingresos' | 'unidades';
  rows: TopProductRow[];
}

export interface InventoryHealthBlock {
  type: 'inventory_health';
  title: string;
  productosActivos: number;
  totalUnidades: number;
  valorInventarioMXN: number;
  agotados: { id: string; nombre: string; stockMinimo: number }[];
  stockBajo: { id: string; nombre: string; stock: number; stockMinimo: number }[];
}

export interface MonthlyRow {
  mes: string; // YYYY-MM
  ingresosMXN: number;
  cogsMXN: number;
  gastosVentaMXN: number;
  gastosOperativosMXN: number;
  gananciaNetaMXN: number;
  margenNetoPct: number;
  numVentas: number;
}

export interface MonthlyTableBlock {
  type: 'monthly_table';
  title: string;
  rows: MonthlyRow[];
}

export interface LowMarginSaleRow {
  saleId: string;
  fecha: string;
  producto: string;
  canalVenta?: string;
  cantidad: number;
  ingresoTotalMXN: number;
  gananciaVentaMXN: number;
  margenPorcentaje: number;
}

export interface LowMarginListBlock {
  type: 'low_margin_list';
  title: string;
  thresholdPct: number;
  rows: LowMarginSaleRow[];
}

export interface SaleProposalPayload {
  kind: 'sale';
  productoId: string;
  productoNombre: string;
  cantidad: number;
  precioVentaUnitarioMXN: number;
  ingresoTotalMXN: number;
  costoEstimadoMXN: number;
  gananciaEstimadaMXN: number;
  margenEstimadoPct: number;
  stockDisponible: number;
  canalVenta?: string;
  ubicacion?: string;
  notas?: string;
}

export interface ExpenseProposalPayload {
  kind: 'expense';
  concepto: string;
  categoria: ExpenseCategory;
  montoMXN: number;
  fecha: string;
  esRecurrente: boolean;
  notas?: string;
}

export interface ActionProposalBlock {
  type: 'action_proposal';
  proposalId: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  resultMessage?: string;
  payload: SaleProposalPayload | ExpenseProposalPayload;
}

export type AgentVisualBlock =
  | KpiGridBlock
  | ChannelsRankingBlock
  | TopProductsBlock
  | InventoryHealthBlock
  | MonthlyTableBlock
  | LowMarginListBlock
  | ActionProposalBlock;

export interface AgentContextSnapshot {
  settings: AppSettings;
  products: Product[];
  batches: PurchaseBatch[];
  sales: Sale[];
  operatingExpenses: OperatingExpense[];
  now?: Date;
}

export interface ChatTurnMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  blocks?: AgentVisualBlock[];
  toolsUsed?: string[];
  error?: boolean;
  createdAt: string;
}

// ============================================================================
// Funciones deterministas de cálculo (100% verídicas, basadas en calculations.ts)
// ============================================================================

const round2 = (n: number): number =>
  Number.isFinite(n) ? Math.round((n + Number.EPSILON) * 100) / 100 : 0;

function shiftDays(base: Date, deltaDays: number): Date {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + deltaDays);
  return d;
}

/** Resuelve el rango inclusivo [startKey, endKey] en YYYY-MM-DD */
export function resolvePeriodRange(
  period: PeriodPreset = 'todo',
  from?: string,
  to?: string,
  now: Date = new Date()
): { startKey: string; endKey: string; label: string } {
  const fromClean = from?.trim() || '';
  const toClean = to?.trim() || '';
  if (fromClean || toClean) {
    return {
      startKey: fromClean,
      endKey: toClean,
      label:
        fromClean && toClean
          ? `${fromClean} a ${toClean}`
          : fromClean
          ? `Desde ${fromClean}`
          : `Hasta ${toClean}`,
    };
  }

  const todayKey = getLocalDateKey(now);
  if (period === 'hoy') {
    return { startKey: todayKey, endKey: todayKey, label: `Hoy (${todayKey})` };
  }
  if (period === 'semana') {
    const startKey = getLocalDateKey(shiftDays(now, -6));
    return { startKey, endKey: todayKey, label: 'Últimos 7 días' };
  }
  if (period === 'mes') {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const lastDay = new Date(y, now.getMonth() + 1, 0).getDate();
    return {
      startKey: `${y}-${m}-01`,
      endKey: `${y}-${m}-${String(lastDay).padStart(2, '0')}`,
      label: now.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }),
    };
  }
  if (period === 'anio') {
    const y = now.getFullYear();
    return { startKey: `${y}-01-01`, endKey: `${y}-12-31`, label: `Año ${y}` };
  }
  return { startKey: '', endKey: '', label: 'Todo el historial' };
}

function isInRange(rawDate: string | undefined, startKey: string, endKey: string): boolean {
  if (!rawDate) return false;
  const key = getLocalDateKey(rawDate);
  if (!key) return false;
  if (startKey && key < startKey) return false;
  if (endKey && key > endKey) return false;
  return true;
}

export function computeKpisBlock(
  ctx: AgentContextSnapshot,
  period: PeriodPreset = 'mes',
  from?: string,
  to?: string
): KpiGridBlock {
  const { startKey, endKey, label } = resolvePeriodRange(period, from, to, ctx.now);
  const filteredSales = ctx.sales.filter((s) => isInRange(s.fecha, startKey, endKey));
  const filteredExpenses = ctx.operatingExpenses.filter((e) =>
    isInRange(e.fecha, startKey, endKey)
  );
  const totals = computeFinancialTotals(filteredSales, filteredExpenses);
  const confirmed = filteredSales.filter((s) => s.estado === 'confirmada');
  const unidadesVendidas = confirmed.reduce((acc, s) => acc + (s.cantidad || 0), 0);
  const ticketPromedioMXN =
    confirmed.length > 0 ? totals.ingresosMXN / confirmed.length : 0;

  return {
    type: 'kpi_grid',
    title: 'Resumen Financiero',
    subtitle: label,
    ingresosMXN: round2(totals.ingresosMXN),
    cogsMXN: round2(totals.cogsMXN),
    gastosVentaMXN: round2(totals.gastosDeVentaMXN),
    gastosOperativosMXN: round2(totals.gastosOperativosMXN),
    gananciaNetaMXN: round2(totals.gananciaMXN),
    margenNetoPct: round2(totals.margenPct),
    numVentas: confirmed.length,
    unidadesVendidas,
    ticketPromedioMXN: round2(ticketPromedioMXN),
  };
}

export function computeChannelsBlock(
  ctx: AgentContextSnapshot,
  period: PeriodPreset = 'todo',
  from?: string,
  to?: string
): ChannelsRankingBlock {
  const { startKey, endKey, label } = resolvePeriodRange(period, from, to, ctx.now);
  const confirmed = ctx.sales.filter(
    (s) => s.estado === 'confirmada' && isInRange(s.fecha, startKey, endKey)
  );

  const map = new Map<
    string,
    { ventas: number; unidades: number; ingresosMXN: number; gananciaMXN: number }
  >();

  for (const s of confirmed) {
    const canal = s.canalVenta?.trim() || 'Sin especificar';
    const curr = map.get(canal) ?? { ventas: 0, unidades: 0, ingresosMXN: 0, gananciaMXN: 0 };
    curr.ventas += 1;
    curr.unidades += s.cantidad || 0;
    curr.ingresosMXN += s.ingresoTotalMXN || 0;
    curr.gananciaMXN += s.gananciaVentaMXN || 0;
    map.set(canal, curr);
  }

  const totalIngresosMXN = confirmed.reduce((acc, s) => acc + (s.ingresoTotalMXN || 0), 0);
  const totalGananciaMXN = confirmed.reduce((acc, s) => acc + (s.gananciaVentaMXN || 0), 0);

  const rows: ChannelRow[] = Array.from(map.entries())
    .map(([canal, d]) => ({
      canal,
      ventas: d.ventas,
      unidades: d.unidades,
      ingresosMXN: round2(d.ingresosMXN),
      gananciaMXN: round2(d.gananciaMXN),
      margenPct: d.ingresosMXN > 0 ? round2((d.gananciaMXN / d.ingresosMXN) * 100) : 0,
      participacionPct:
        totalIngresosMXN > 0 ? round2((d.ingresosMXN / totalIngresosMXN) * 100) : 0,
    }))
    .sort((a, b) => b.gananciaMXN - a.gananciaMXN || b.ingresosMXN - a.ingresosMXN);

  return {
    type: 'channels_ranking',
    title: 'Ventas por Canal',
    subtitle: label,
    totalIngresosMXN: round2(totalIngresosMXN),
    totalGananciaMXN: round2(totalGananciaMXN),
    rows,
  };
}

export function computeTopProductsBlock(
  ctx: AgentContextSnapshot,
  metric: 'ganancia' | 'ingresos' | 'unidades' = 'ganancia',
  limit: number = 6,
  period: PeriodPreset = 'todo',
  from?: string,
  to?: string
): TopProductsBlock {
  const { startKey, endKey, label } = resolvePeriodRange(period, from, to, ctx.now);
  const confirmed = ctx.sales.filter(
    (s) => s.estado === 'confirmada' && isInRange(s.fecha, startKey, endKey)
  );

  const map = new Map<
    string,
    { unidades: number; ingresosMXN: number; gananciaMXN: number }
  >();

  for (const s of confirmed) {
    const curr = map.get(s.productoId) ?? { unidades: 0, ingresosMXN: 0, gananciaMXN: 0 };
    curr.unidades += s.cantidad || 0;
    curr.ingresosMXN += s.ingresoTotalMXN || 0;
    curr.gananciaMXN += s.gananciaVentaMXN || 0;
    map.set(s.productoId, curr);
  }

  const safeLimit = Math.max(1, Math.min(15, Math.floor(limit) || 6));
  const rows: TopProductRow[] = Array.from(map.entries())
    .map(([productoId, d]) => {
      const prod = ctx.products.find((p) => p.id === productoId);
      return {
        productoId,
        nombre: prod?.nombre || 'Producto eliminado',
        unidades: d.unidades,
        ingresosMXN: round2(d.ingresosMXN),
        gananciaMXN: round2(d.gananciaMXN),
        margenPct: d.ingresosMXN > 0 ? round2((d.gananciaMXN / d.ingresosMXN) * 100) : 0,
        stockActual: getProductTotalStock(productoId, ctx.batches),
      };
    })
    .sort((a, b) => {
      if (metric === 'ingresos') return b.ingresosMXN - a.ingresosMXN;
      if (metric === 'unidades') return b.unidades - a.unidades;
      return b.gananciaMXN - a.gananciaMXN;
    })
    .slice(0, safeLimit);

  const metricLabel =
    metric === 'ingresos' ? 'Ingresos' : metric === 'unidades' ? 'Unidades' : 'Ganancia';

  return {
    type: 'top_products',
    title: `Top Productos por ${metricLabel}`,
    subtitle: label,
    metric,
    rows,
  };
}

export function computeInventoryHealthBlock(ctx: AgentContextSnapshot): InventoryHealthBlock {
  const activeProducts = ctx.products.filter((p) => !p.archivado);
  const agotados: InventoryHealthBlock['agotados'] = [];
  const stockBajo: InventoryHealthBlock['stockBajo'] = [];
  let totalUnidades = 0;

  for (const p of activeProducts) {
    const stock = getProductTotalStock(p.id, ctx.batches);
    totalUnidades += stock;
    const min = p.stockMinimo ?? ctx.settings.defaultMinStock ?? 2;
    if (stock === 0) {
      agotados.push({ id: p.id, nombre: p.nombre, stockMinimo: min });
    } else if (stock <= min) {
      stockBajo.push({ id: p.id, nombre: p.nombre, stock, stockMinimo: min });
    }
  }

  // Valor en inventario a costo real FIFO de lotes activos de productos no archivados
  const activeIds = new Set(activeProducts.map((p) => p.id));
  const valorInventarioMXN = ctx.batches.reduce((acc, b) => {
    if (!activeIds.has(b.productoId) || b.cantidadDisponible <= 0) return acc;
    return acc + b.cantidadDisponible * b.costoUnitarioRealMXN;
  }, 0);

  return {
    type: 'inventory_health',
    title: 'Salud de Inventario',
    productosActivos: activeProducts.length,
    totalUnidades,
    valorInventarioMXN: round2(valorInventarioMXN),
    agotados: agotados.slice(0, 12),
    stockBajo: stockBajo.sort((a, b) => a.stock - b.stock).slice(0, 12),
  };
}

export function computeMonthlyBreakdownBlock(
  ctx: AgentContextSnapshot,
  months: number = 6
): MonthlyTableBlock {
  const monthKeys = new Set<string>();
  for (const s of ctx.sales) {
    const k = getLocalDateKey(s.fecha);
    if (k.length >= 7) monthKeys.add(k.slice(0, 7));
  }
  for (const e of ctx.operatingExpenses) {
    const k = getLocalDateKey(e.fecha);
    if (k.length >= 7) monthKeys.add(k.slice(0, 7));
  }

  const safeMonths = Math.max(1, Math.min(18, Math.floor(months) || 6));
  const sortedKeys = Array.from(monthKeys).sort().reverse().slice(0, safeMonths);

  const rows: MonthlyRow[] = sortedKeys.map((mes) => {
    const mSales = ctx.sales.filter((s) => getLocalDateKey(s.fecha).startsWith(mes));
    const mExpenses = ctx.operatingExpenses.filter((e) =>
      getLocalDateKey(e.fecha).startsWith(mes)
    );
    const totals = computeFinancialTotals(mSales, mExpenses);
    const numVentas = mSales.filter((s) => s.estado === 'confirmada').length;
    return {
      mes,
      ingresosMXN: round2(totals.ingresosMXN),
      cogsMXN: round2(totals.cogsMXN),
      gastosVentaMXN: round2(totals.gastosDeVentaMXN),
      gastosOperativosMXN: round2(totals.gastosOperativosMXN),
      gananciaNetaMXN: round2(totals.gananciaMXN),
      margenNetoPct: round2(totals.margenPct),
      numVentas,
    };
  });

  return {
    type: 'monthly_table',
    title: 'Desglose Mensual',
    rows,
  };
}

export function computeLowMarginBlock(
  ctx: AgentContextSnapshot,
  thresholdPct: number = 25,
  limit: number = 8
): LowMarginListBlock {
  const safeThreshold = Number.isFinite(thresholdPct) ? thresholdPct : 25;
  const safeLimit = Math.max(1, Math.min(15, Math.floor(limit) || 8));

  const rows: LowMarginSaleRow[] = ctx.sales
    .filter((s) => s.estado === 'confirmada' && s.margenPorcentaje < safeThreshold)
    .sort((a, b) => a.margenPorcentaje - b.margenPorcentaje)
    .slice(0, safeLimit)
    .map((s) => {
      const prod = ctx.products.find((p) => p.id === s.productoId);
      return {
        saleId: s.id,
        fecha: getLocalDateKey(s.fecha),
        producto: prod?.nombre || 'Producto eliminado',
        canalVenta: s.canalVenta,
        cantidad: s.cantidad,
        ingresoTotalMXN: round2(s.ingresoTotalMXN),
        gananciaVentaMXN: round2(s.gananciaVentaMXN),
        margenPorcentaje: round2(s.margenPorcentaje),
      };
    });

  return {
    type: 'low_margin_list',
    title: `Ventas con Margen < ${safeThreshold}%`,
    thresholdPct: safeThreshold,
    rows,
  };
}

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function findProductByName(products: Product[], query: string): Product | null {
  const q = normalizeText(query);
  if (!q) return null;
  const active = products.filter((p) => !p.archivado);
  // 1. Coincidencia exacta
  const exact = active.find(
    (p) => normalizeText(p.nombre) === q || (p.sku && normalizeText(p.sku) === q)
  );
  if (exact) return exact;
  // 2. Inclusión directa
  const contains = active.find(
    (p) => normalizeText(p.nombre).includes(q) || q.includes(normalizeText(p.nombre))
  );
  if (contains) return contains;
  // 3. Coincidencia por tokens
  const tokens = q.split(/\s+/).filter((t) => t.length > 1);
  if (tokens.length === 0) return null;
  let best: { p: Product; score: number } | null = null;
  for (const p of active) {
    const norm = normalizeText(`${p.nombre} ${p.sku || ''}`);
    const hits = tokens.filter((t) => norm.includes(t)).length;
    if (hits > 0 && (!best || hits > best.score)) {
      best = { p, score: hits };
    }
  }
  return best?.p || null;
}

const VALID_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'renta',
  'servicios',
  'nomina',
  'mantenimiento',
  'insumos',
  'marketing',
  'otros',
];

// ============================================================================
// Declaraciones de herramientas para Gemini Function Calling
// ============================================================================

const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'get_financial_kpis',
    description:
      'Calcula KPIs financieros exactos (ingresos, costo de mercancía FIFO, gastos de venta, gastos operativos, ganancia neta, margen %, número de ventas, unidades y ticket promedio) para un período o rango de fechas.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        period: {
          type: Type.STRING,
          enum: ['hoy', 'semana', 'mes', 'anio', 'todo'],
          description: 'Período predefinido si no se especifican fechas exactas.',
        },
        from: { type: Type.STRING, description: 'Fecha inicio YYYY-MM-DD (opcional).' },
        to: { type: Type.STRING, description: 'Fecha fin YYYY-MM-DD (opcional).' },
      },
    },
  },
  {
    name: 'get_sales_by_channel',
    description:
      'Desglosa ventas confirmadas por canal de venta (ej. WhatsApp, Instagram, Tienda, Sin especificar): ingresos, ganancia, margen %, ventas, unidades y participación %.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        period: {
          type: Type.STRING,
          enum: ['hoy', 'semana', 'mes', 'anio', 'todo'],
          description: 'Período a analizar (por defecto todo).',
        },
        from: { type: Type.STRING, description: 'Fecha inicio YYYY-MM-DD (opcional).' },
        to: { type: Type.STRING, description: 'Fecha fin YYYY-MM-DD (opcional).' },
      },
    },
  },
  {
    name: 'get_top_products',
    description:
      'Obtiene el ranking de productos más vendidos o rentables ordenados por ganancia, ingresos o unidades.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        metric: {
          type: Type.STRING,
          enum: ['ganancia', 'ingresos', 'unidades'],
          description: 'Criterio de ordenamiento.',
        },
        limit: { type: Type.NUMBER, description: 'Cantidad máxima de productos (default 6).' },
        period: {
          type: Type.STRING,
          enum: ['hoy', 'semana', 'mes', 'anio', 'todo'],
        },
        from: { type: Type.STRING },
        to: { type: Type.STRING },
      },
    },
  },
  {
    name: 'get_inventory_health',
    description:
      'Consulta la salud actual del inventario: productos activos, unidades totales, capital invertido a costo real FIFO, productos agotados y productos con stock bajo.',
  },
  {
    name: 'get_monthly_breakdown',
    description:
      'Devuelve el estado de resultados mes a mes (YYYY-MM) con ingresos, costos, gastos operativos, ganancia neta y margen %.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        months: { type: Type.NUMBER, description: 'Número de meses recientes (default 6).' },
      },
    },
  },
  {
    name: 'get_low_margin_sales',
    description:
      'Lista las ventas confirmadas cuyo margen porcentual está por debajo de un umbral dado (default 25%).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        thresholdPct: { type: Type.NUMBER, description: 'Umbral de margen % (default 25).' },
        limit: { type: Type.NUMBER, description: 'Cantidad máxima de ventas (default 8).' },
      },
    },
  },
  {
    name: 'propose_sale',
    description:
      'Prepara una tarjeta de confirmación para registrar una venta. NUNCA guarda sin que el usuario presione Confirmar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        productoNombre: {
          type: Type.STRING,
          description: 'Nombre o SKU del producto vendido.',
        },
        cantidad: { type: Type.NUMBER, description: 'Cantidad de unidades vendidas (>= 1).' },
        precioUnitarioMXN: {
          type: Type.NUMBER,
          description: 'Precio de venta unitario en MXN. Si se omite, usa el precio sugerido del producto.',
        },
        canalVenta: {
          type: Type.STRING,
          description: 'Canal de venta (ej. WhatsApp, Instagram, Tienda). Opcional.',
        },
        ubicacion: {
          type: Type.STRING,
          description:
            'Ubicación, dirección, colonia, punto de entrega o coordenadas GPS de la venta (ej. "Centro, Guadalajara", "Plaza Patria", "20.6736, -103.344"). Pon aquí SIEMPRE cualquier ubicación o lugar mencionado por el usuario, NUNCA en notas.',
        },
        notas: {
          type: Type.STRING,
          description:
            'Notas adicionales opcionales (NO pongas aquí ubicaciones, direcciones ni lugares de entrega; esos van siempre en ubicacion).',
        },
      },
      required: ['productoNombre', 'cantidad'],
    },
  },
  {
    name: 'propose_expense',
    description:
      'Prepara una tarjeta de confirmación para registrar un gasto operativo. NUNCA guarda sin que el usuario presione Confirmar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        concepto: { type: Type.STRING, description: 'Descripción del gasto.' },
        montoMXN: { type: Type.NUMBER, description: 'Monto del gasto en MXN (> 0).' },
        categoria: {
          type: Type.STRING,
          enum: ['renta', 'servicios', 'nomina', 'mantenimiento', 'insumos', 'marketing', 'otros'],
        },
        fecha: { type: Type.STRING, description: 'Fecha YYYY-MM-DD (default hoy).' },
        esRecurrente: { type: Type.BOOLEAN },
        notas: { type: Type.STRING },
      },
      required: ['concepto', 'montoMXN'],
    },
  },
];

function buildSystemInstruction(ctx: AgentContextSnapshot): string {
  const today = getLocalDateKey(ctx.now ?? new Date());
  const channels = ctx.settings.salesChannels?.length
    ? ctx.settings.salesChannels.join(', ')
    : 'Ninguno configurado todavía';
  return `Eres el copiloto financiero y de inventario de "${ctx.settings.businessName || 'Margen'}".
Hoy es ${today}. Moneda contable base: MXN (visualización: ${ctx.settings.displayCurrency}).
Canales de venta configurados: ${channels}.

Reglas ESTRICTAS:
1. NUNCA calcules sumas, márgenes, rankings ni conteos mentalmente. Llama SIEMPRE a las herramientas disponibles antes de responder con datos.
2. Cita ÚNICAMENTE cifras exactas devueltas por las herramientas. Si una herramienta devuelve 0 o lista vacía, dilo claramente sin inventar nada.
3. La interfaz YA muestra tarjetas visuales y tablas con los datos de cada herramienta que llamas, así que tu texto debe ser BREVE, claro y accionable (2 a 4 puntos clave o conclusiones directas; no repitas tablas enteras en texto).
4. Si el usuario pide registrar una venta o gasto, llama a propose_sale o propose_expense e indícale que revise y presione "Confirmar" en la tarjeta. Si el usuario menciona una ubicación, dirección, colonia, tienda, lugar de entrega o coordenadas GPS para una venta, pásalo SIEMPRE en el parámetro "ubicacion" de propose_sale (NUNCA en "notas").
5. Responde siempre en español natural y profesional.`;
}

export function executeTool(
  name: string,
  args: Record<string, unknown>,
  ctx: AgentContextSnapshot
): { response: Record<string, unknown>; block?: AgentVisualBlock } {
  switch (name) {
    case 'get_financial_kpis': {
      const block = computeKpisBlock(
        ctx,
        (args.period as PeriodPreset) || 'mes',
        args.from as string | undefined,
        args.to as string | undefined
      );
      return { response: block as unknown as Record<string, unknown>, block };
    }
    case 'get_sales_by_channel': {
      const block = computeChannelsBlock(
        ctx,
        (args.period as PeriodPreset) || 'todo',
        args.from as string | undefined,
        args.to as string | undefined
      );
      return { response: block as unknown as Record<string, unknown>, block };
    }
    case 'get_top_products': {
      const block = computeTopProductsBlock(
        ctx,
        (args.metric as 'ganancia' | 'ingresos' | 'unidades') || 'ganancia',
        typeof args.limit === 'number' ? args.limit : 6,
        (args.period as PeriodPreset) || 'todo',
        args.from as string | undefined,
        args.to as string | undefined
      );
      return { response: block as unknown as Record<string, unknown>, block };
    }
    case 'get_inventory_health': {
      const block = computeInventoryHealthBlock(ctx);
      return { response: block as unknown as Record<string, unknown>, block };
    }
    case 'get_monthly_breakdown': {
      const block = computeMonthlyBreakdownBlock(
        ctx,
        typeof args.months === 'number' ? args.months : 6
      );
      return { response: block as unknown as Record<string, unknown>, block };
    }
    case 'get_low_margin_sales': {
      const block = computeLowMarginBlock(
        ctx,
        typeof args.thresholdPct === 'number' ? args.thresholdPct : 25,
        typeof args.limit === 'number' ? args.limit : 8
      );
      return { response: block as unknown as Record<string, unknown>, block };
    }
    case 'propose_sale': {
      const nombreQuery = String(args.productoNombre || '').trim();
      const prod = findProductByName(ctx.products, nombreQuery);
      if (!prod) {
        const disponibles = ctx.products
          .filter((p) => !p.archivado)
          .slice(0, 15)
          .map((p) => p.nombre);
        return {
          response: {
            ok: false,
            error: `No encontré ningún producto activo parecido a "${nombreQuery}".`,
            productosDisponibles: disponibles,
          },
        };
      }
      const stockDisponible = getProductTotalStock(prod.id, ctx.batches);
      const cantidad = Math.max(1, Math.floor(Number(args.cantidad) || 1));
      if (stockDisponible < cantidad) {
        return {
          response: {
            ok: false,
            error: `Stock insuficiente para "${prod.nombre}": solo hay ${stockDisponible} unidad(es) disponibles.`,
            stockDisponible,
          },
        };
      }
      const precioUnitario =
        typeof args.precioUnitarioMXN === 'number' && args.precioUnitarioMXN >= 0
          ? args.precioUnitarioMXN
          : prod.precioSugerido ?? 0;

      const fifo = calculateFifoAllocation(prod.id, cantidad, ctx.batches);
      const ingresoTotalMXN = round2(cantidad * precioUnitario);
      const costoEstimadoMXN = round2(fifo.cogsMXN);
      const gananciaEstimadaMXN = round2(ingresoTotalMXN - costoEstimadoMXN);
      const margenEstimadoPct =
        ingresoTotalMXN > 0 ? round2((gananciaEstimadaMXN / ingresoTotalMXN) * 100) : 0;

      // Normaliza canal si coincide con alguno ya configurado
      const rawCanal = typeof args.canalVenta === 'string' ? args.canalVenta.trim() : '';
      const matchedCanal =
        rawCanal && ctx.settings.salesChannels?.length
          ? ctx.settings.salesChannels.find(
              (c) => normalizeText(c) === normalizeText(rawCanal)
            ) || rawCanal
          : rawCanal || undefined;

      const block: ActionProposalBlock = {
        type: 'action_proposal',
        proposalId: `prop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        status: 'pending',
        payload: {
          kind: 'sale',
          productoId: prod.id,
          productoNombre: prod.nombre,
          cantidad,
          precioVentaUnitarioMXN: precioUnitario,
          ingresoTotalMXN,
          costoEstimadoMXN,
          gananciaEstimadaMXN,
          margenEstimadoPct,
          stockDisponible,
          canalVenta: matchedCanal,
          ubicacion:
            typeof args.ubicacion === 'string' ? args.ubicacion.trim() || undefined : undefined,
          notas: typeof args.notas === 'string' ? args.notas.trim() || undefined : undefined,
        },
      };
      return { response: { ok: true, propuesta: block.payload }, block };
    }
    case 'propose_expense': {
      const concepto = String(args.concepto || '').trim();
      const montoMXN = Number(args.montoMXN);
      if (!concepto || !Number.isFinite(montoMXN) || montoMXN <= 0) {
        return {
          response: { ok: false, error: 'Necesito un concepto y un monto mayor a 0.' },
        };
      }
      const rawCat = String(args.categoria || 'otros') as ExpenseCategory;
      const categoria = VALID_EXPENSE_CATEGORIES.includes(rawCat) ? rawCat : 'otros';
      const fecha =
        typeof args.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(args.fecha.trim())
          ? args.fecha.trim()
          : getLocalDateKey(ctx.now ?? new Date());

      const block: ActionProposalBlock = {
        type: 'action_proposal',
        proposalId: `prop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        status: 'pending',
        payload: {
          kind: 'expense',
          concepto,
          categoria,
          montoMXN: round2(montoMXN),
          fecha,
          esRecurrente: Boolean(args.esRecurrente),
          notas: typeof args.notas === 'string' ? args.notas.trim() || undefined : undefined,
        },
      };
      return { response: { ok: true, propuesta: block.payload }, block };
    }
    default:
      return { response: { error: `Herramienta desconocida: ${name}` } };
  }
}

export async function runMargenAgent(params: {
  apiKey: string;
  model: GeminiModelId;
  history: ChatTurnMessage[];
  userMessage: string;
  ctx: AgentContextSnapshot;
}): Promise<{
  text: string;
  blocks: AgentVisualBlock[];
  toolsUsed: string[];
}> {
  const { apiKey, model, history, userMessage, ctx } = params;
  const ai = new GoogleGenAI({ apiKey });

  // Conserva los últimos 10 mensajes como contexto conversacional ligero
  const contents: Content[] = history
    .filter((m) => !m.error && m.text.trim())
    .slice(-10)
    .map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }],
    }));

  contents.push({
    role: 'user',
    parts: [{ text: userMessage }],
  });

  const blocks: AgentVisualBlock[] = [];
  const toolsUsed: string[] = [];

  for (let round = 0; round < 4; round++) {
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: buildSystemInstruction(ctx),
        temperature: 0.2,
        tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
      },
    });

    const calls = response.functionCalls;
    if (!calls || calls.length === 0) {
      return {
        text: response.text?.trim() || 'Listo, aquí tienes los datos.',
        blocks,
        toolsUsed,
      };
    }

    // Agrega el turno del modelo con sus functionCalls tal como lo devolvió la API
    const modelContent = response.candidates?.[0]?.content;
    if (modelContent) {
      contents.push(modelContent);
    } else {
      contents.push({
        role: 'model',
        parts: calls.map((c) => ({ functionCall: c })),
      });
    }

    // Ejecuta cada herramienta determinista y adjunta bloques visuales + respuestas
    const responseParts: Part[] = [];
    for (const call of calls) {
      const toolName = call.name || '';
      toolsUsed.push(toolName);
      const { response: toolResult, block } = executeTool(
        toolName,
        (call.args as Record<string, unknown>) || {},
        ctx
      );
      if (block) {
        blocks.push(block);
      }
      responseParts.push({
        functionResponse: {
          name: toolName,
          ...(call.id ? { id: call.id } : {}),
          response: toolResult,
        },
      });
    }

    contents.push({
      role: 'user',
      parts: responseParts,
    });
  }

  return {
    text: 'Aquí tienes el desglose exacto con tus datos actuales.',
    blocks,
    toolsUsed,
  };
}
