import {
  BusinessRawData,
  InventoryAdjustment,
  OperatingExpense,
  Product,
  PurchaseBatch,
  Sale,
} from './types';

export type MetricPeriod = 'dia' | 'sem' | 'mes';

export interface SnapshotOptions {
  from?: string;
  to?: string;
  limit?: number;
  includeRecords?: boolean;
  timeZone?: string;
  now?: Date;
}

const DEFAULT_TIMEZONE = 'America/Mexico_City';

const round2 = (n: number): number =>
  Number.isFinite(n) ? Math.round((n + Number.EPSILON) * 100) / 100 : 0;

/** Valida la zona horaria y cae a America/Mexico_City si es inválida */
export function resolveTimeZone(tz?: string): string {
  const candidate = tz?.trim() || DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

/** Convierte una fecha ISO, YYYY-MM-DD o Date a clave YYYY-MM-DD en la zona horaria indicada */
export function getDateKeyInTz(
  dateInput: string | Date | undefined,
  timeZone: string = DEFAULT_TIMEZONE
): string {
  if (!dateInput) return '';
  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  }
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '';

  const tz = resolveTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);

  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return y && m && day ? `${y}-${m}-${day}` : '';
}

/** Desplaza N días desde una fecha clave YYYY-MM-DD */
function shiftDateKey(baseKey: string, deltaDays: number): string {
  const [y, m, d] = baseKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

/** Días calendario entre dos claves YYYY-MM-DD (end - start) */
function diffDays(startKey: string, endKey: string): number {
  if (!startKey || !endKey) return 0;
  const a = Date.parse(`${startKey}T12:00:00Z`);
  const b = Date.parse(`${endKey}T12:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

/** Rango inclusivo YYYY-MM-DD para día, últimos 7 días o mes calendario actual */
export function getPeriodRangeInTz(
  period: MetricPeriod,
  timeZone: string,
  now: Date = new Date()
): { startKey: string; endKey: string } {
  const todayKey = getDateKeyInTz(now, timeZone);
  if (period === 'dia') {
    return { startKey: todayKey, endKey: todayKey };
  }
  if (period === 'sem') {
    return { startKey: shiftDateKey(todayKey, -6), endKey: todayKey };
  }
  const [y, m] = todayKey.split('-').map(Number);
  const monthStart = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-01`;
  const lastDay = new Date(Date.UTC(y, m, 0, 12, 0, 0)).toISOString().slice(0, 10);
  return { startKey: monthStart, endKey: lastDay };
}

/** Totales financieros para un rango de fechas [startKey, endKey] */
function computeRangeTotals(
  sales: Sale[],
  expenses: OperatingExpense[],
  startKey: string,
  endKey: string,
  timeZone: string
) {
  const inRange = (raw?: string) => {
    const key = getDateKeyInTz(raw, timeZone);
    return key !== '' && (!startKey || key >= startKey) && (!endKey || key <= endKey);
  };

  const confirmed = sales.filter((s) => s.estado === 'confirmada' && inRange(s.fecha));
  const cancelled = sales.filter((s) => s.estado === 'cancelada' && inRange(s.fecha));
  const periodExpenses = expenses.filter((e) => inRange(e.fecha));

  const ingresosMXN = confirmed.reduce((s, v) => s + (v.ingresoTotalMXN || 0), 0);
  const cogsMXN = confirmed.reduce((s, v) => s + (v.costoUnidadesVendidasMXN || 0), 0);
  const gastosVentaMXN = confirmed.reduce((s, v) => s + (v.gastosDeVentaTotalMXN || 0), 0);
  const gananciaVentasMXN = confirmed.reduce((s, v) => s + (v.gananciaVentaMXN || 0), 0);
  const gastosOperativosMXN = periodExpenses.reduce((s, e) => s + (e.montoMXN || 0), 0);
  const unidadesVendidas = confirmed.reduce((s, v) => s + (v.cantidad || 0), 0);

  // Igual que InicioView / getPeriodTotals y descontando gastos propios de la venta
  const egresoTotalMXN = cogsMXN + gastosVentaMXN + gastosOperativosMXN;
  const gananciaNetaMXN = ingresosMXN - egresoTotalMXN;
  const margenNetoPct = ingresosMXN > 0 ? (gananciaNetaMXN / ingresosMXN) * 100 : 0;
  const margenBrutoVentasPct = ingresosMXN > 0 ? (gananciaVentasMXN / ingresosMXN) * 100 : 0;

  return {
    rango: { desde: startKey || null, hasta: endKey || null },
    ventasConfirmadas: confirmed.length,
    ventasCanceladas: cancelled.length,
    unidadesVendidas,
    ticketPromedioMXN: confirmed.length > 0 ? round2(ingresosMXN / confirmed.length) : 0,
    ingresosMXN: round2(ingresosMXN),
    cogsMXN: round2(cogsMXN),
    gastosVentaMXN: round2(gastosVentaMXN),
    gananciaBrutaVentasMXN: round2(gananciaVentasMXN),
    margenBrutoVentasPct: round2(margenBrutoVentasPct),
    gastosOperativosMXN: round2(gastosOperativosMXN),
    egresoTotalMXN: round2(egresoTotalMXN),
    gananciaNetaMXN: round2(gananciaNetaMXN),
    margenNetoPct: round2(margenNetoPct),
  };
}

/** Limpia URLs base64 largas de imágenes para no inflar el payload de la IA */
export function sanitizeProductForAgent(product: Product) {
  const hasDataUri = typeof product.imagen === 'string' && product.imagen.startsWith('data:');
  return {
    id: product.id,
    nombre: product.nombre,
    categoriaId: product.categoriaId,
    descripcion: product.descripcion ?? null,
    sku: product.sku ?? null,
    precioSugeridoMXN: product.precioSugerido ?? null,
    stockMinimo: product.stockMinimo ?? 0,
    archivado: Boolean(product.archivado),
    tieneImagen: Boolean(product.imagen),
    imagenUrl: hasDataUri ? null : (product.imagen ?? null),
    createdAt: product.createdAt,
  };
}

/** Filtra registros por rango YYYY-MM-DD (inclusive) */
export function filterByDateRange<T extends { fecha?: string }>(
  items: T[],
  from: string | undefined,
  to: string | undefined,
  timeZone: string
): T[] {
  if (!from && !to) return items;
  return items.filter((item) => {
    const key = getDateKeyInTz(item.fecha, timeZone);
    if (!key) return false;
    if (from && key < from) return false;
    if (to && key > to) return false;
    return true;
  });
}

/** Construye el snapshot analítico completo de un negocio para consumo de un agente IA */
export function buildBusinessPayload(
  raw: BusinessRawData,
  options: SnapshotOptions = {}
) {
  const timeZone = resolveTimeZone(options.timeZone || raw.settings.timeZone);
  const now = options.now ?? new Date();
  const todayKey = getDateKeyInTz(now, timeZone);
  const defaultMinStock = raw.settings.defaultMinStock ?? 2;

  const categoryMap = new Map(raw.categories.map((c) => [c.id, c.nombre]));
  const productMap = new Map(raw.products.map((p) => [p.id, p]));

  const confirmedSales = raw.sales.filter((s) => s.estado === 'confirmada');

  // --- 1. Resúmenes por temporalidad ---
  const diaRange = getPeriodRangeInTz('dia', timeZone, now);
  const semRange = getPeriodRangeInTz('sem', timeZone, now);
  const mesRange = getPeriodRangeInTz('mes', timeZone, now);

  const hoy = computeRangeTotals(raw.sales, raw.expenses, diaRange.startKey, diaRange.endKey, timeZone);
  const ultimos7Dias = computeRangeTotals(raw.sales, raw.expenses, semRange.startKey, semRange.endKey, timeZone);
  const mesActual = computeRangeTotals(raw.sales, raw.expenses, mesRange.startKey, mesRange.endKey, timeZone);
  const historicoBase = computeRangeTotals(raw.sales, raw.expenses, '', '', timeZone);

  const gastosExtraComprasMXN = raw.batches.reduce(
    (acc, b) => acc + (b.gastosDeCompra || []).reduce((s, g) => s + (g.montoMXN || 0), 0),
    0
  );
  const totalInvertidoComprasMXN = raw.batches.reduce(
    (acc, b) => acc + (b.costoTotalMXN || 0),
    0
  );
  const perdidasAjustesMXN = raw.adjustments.reduce(
    (acc, a) => acc + (a.perdidaTotalMXN || 0),
    0
  );
  const roiHistoricoPct =
    historicoBase.egresoTotalMXN > 0
      ? (historicoBase.gananciaNetaMXN / historicoBase.egresoTotalMXN) * 100
      : 0;

  // --- 2. Desglose mensual histórico (YYYY-MM) ---
  const monthlyMap = new Map<
    string,
    {
      mes: string;
      ingresosMXN: number;
      cogsMXN: number;
      gastosVentaMXN: number;
      gastosOperativosMXN: number;
      comprasLotesMXN: number;
      ventasCount: number;
      unidadesVendidas: number;
    }
  >();

  const ensureMonth = (monthKey: string) => {
    let row = monthlyMap.get(monthKey);
    if (!row) {
      row = {
        mes: monthKey,
        ingresosMXN: 0,
        cogsMXN: 0,
        gastosVentaMXN: 0,
        gastosOperativosMXN: 0,
        comprasLotesMXN: 0,
        ventasCount: 0,
        unidadesVendidas: 0,
      };
      monthlyMap.set(monthKey, row);
    }
    return row;
  };

  for (const s of confirmedSales) {
    const key = getDateKeyInTz(s.fecha, timeZone).slice(0, 7);
    if (!key) continue;
    const row = ensureMonth(key);
    row.ingresosMXN += s.ingresoTotalMXN || 0;
    row.cogsMXN += s.costoUnidadesVendidasMXN || 0;
    row.gastosVentaMXN += s.gastosDeVentaTotalMXN || 0;
    row.ventasCount += 1;
    row.unidadesVendidas += s.cantidad || 0;
  }

  for (const e of raw.expenses) {
    const key = getDateKeyInTz(e.fecha, timeZone).slice(0, 7);
    if (!key) continue;
    ensureMonth(key).gastosOperativosMXN += e.montoMXN || 0;
  }

  for (const b of raw.batches) {
    const key = getDateKeyInTz(b.fecha, timeZone).slice(0, 7);
    if (!key) continue;
    ensureMonth(key).comprasLotesMXN += b.costoTotalMXN || 0;
  }

  const desgloseMensual = Array.from(monthlyMap.values())
    .sort((a, b) => b.mes.localeCompare(a.mes))
    .map((m) => {
      const egresos = m.cogsMXN + m.gastosVentaMXN + m.gastosOperativosMXN;
      const ganancia = m.ingresosMXN - egresos;
      return {
        mes: m.mes,
        ventasCount: m.ventasCount,
        unidadesVendidas: m.unidadesVendidas,
        ingresosMXN: round2(m.ingresosMXN),
        cogsMXN: round2(m.cogsMXN),
        gastosVentaMXN: round2(m.gastosVentaMXN),
        gastosOperativosMXN: round2(m.gastosOperativosMXN),
        comprasLotesMXN: round2(m.comprasLotesMXN),
        gananciaNetaMXN: round2(ganancia),
        margenNetoPct: m.ingresosMXN > 0 ? round2((ganancia / m.ingresosMXN) * 100) : 0,
      };
    });

  // --- 3. Serie diaria últimos 30 días ---
  const ultimos30Dias = Array.from({ length: 30 }).map((_, idx) => {
    const dateKey = shiftDateKey(todayKey, -(29 - idx));
    const daySales = confirmedSales.filter(
      (s) => getDateKeyInTz(s.fecha, timeZone) === dateKey
    );
    const dayExp = raw.expenses
      .filter((e) => getDateKeyInTz(e.fecha, timeZone) === dateKey)
      .reduce((acc, e) => acc + (e.montoMXN || 0), 0);
    const rev = daySales.reduce((acc, s) => acc + (s.ingresoTotalMXN || 0), 0);
    const cogs = daySales.reduce((acc, s) => acc + (s.costoUnidadesVendidasMXN || 0), 0);
    const saleExp = daySales.reduce((acc, s) => acc + (s.gastosDeVentaTotalMXN || 0), 0);
    const egresos = cogs + saleExp + dayExp;
    return {
      fecha: dateKey,
      ventasCount: daySales.length,
      ingresosMXN: round2(rev),
      egresosMXN: round2(egresos),
      gananciaNetaMXN: round2(rev - egresos),
    };
  });

  // --- 4. Gastos operativos por categoría ---
  const expenseCatMap = new Map<string, { totalMXN: number; count: number; recurrentes: number }>();
  for (const e of raw.expenses) {
    const cat = e.categoria || 'otros';
    const prev = expenseCatMap.get(cat) ?? { totalMXN: 0, count: 0, recurrentes: 0 };
    expenseCatMap.set(cat, {
      totalMXN: prev.totalMXN + (e.montoMXN || 0),
      count: prev.count + 1,
      recurrentes: prev.recurrentes + (e.esRecurrente ? 1 : 0),
    });
  }
  const gastosPorCategoria = Array.from(expenseCatMap.entries())
    .map(([categoria, v]) => ({
      categoria,
      registros: v.count,
      recurrentes: v.recurrentes,
      totalMXN: round2(v.totalMXN),
    }))
    .sort((a, b) => b.totalMXN - a.totalMXN);

  // --- 5. Análisis por producto (inventario + FIFO + rotación + alertas) ---
  const thirtyDaysAgoKey = shiftDateKey(todayKey, -29);
  const batchesByProduct = new Map<string, PurchaseBatch[]>();
  for (const b of raw.batches) {
    const list = batchesByProduct.get(b.productoId) ?? [];
    list.push(b);
    batchesByProduct.set(b.productoId, list);
  }

  const salesByProduct = new Map<string, Sale[]>();
  for (const s of confirmedSales) {
    const list = salesByProduct.get(s.productoId) ?? [];
    list.push(s);
    salesByProduct.set(s.productoId, list);
  }

  let valorInventarioCostoMXN = 0;
  let valorInventarioVentaEstimadoMXN = 0;
  let unidadesTotalesEnStock = 0;

  const productosAnalizados = raw.products.map((p) => {
    const pBatches = batchesByProduct.get(p.id) ?? [];
    const pSales = salesByProduct.get(p.id) ?? [];
    const sortedBatches = [...pBatches].sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
    const activeBatches = sortedBatches.filter((b) => (b.cantidadDisponible || 0) > 0);

    const stockActual = activeBatches.reduce((sum, b) => sum + (b.cantidadDisponible || 0), 0);
    const valorStockCostoMXN = activeBatches.reduce(
      (sum, b) => sum + (b.cantidadDisponible || 0) * (b.costoUnitarioRealMXN || 0),
      0
    );
    const costoPromedioRealMXN =
      stockActual > 0
        ? valorStockCostoMXN / stockActual
        : sortedBatches.length > 0
          ? sortedBatches[sortedBatches.length - 1].costoUnitarioRealMXN || 0
          : 0;
    const costoSiguienteLoteFifoMXN =
      activeBatches.length > 0 ? activeBatches[0].costoUnitarioRealMXN || 0 : costoPromedioRealMXN;

    const precioSugerido = p.precioSugerido ?? 0;
    const valorPotencialVentaMXN = precioSugerido > 0 ? stockActual * precioSugerido : 0;

    if (!p.archivado) {
      unidadesTotalesEnStock += stockActual;
      valorInventarioCostoMXN += valorStockCostoMXN;
      valorInventarioVentaEstimadoMXN += valorPotencialVentaMXN;
    }

    const unidadesVendidas = pSales.reduce((sum, s) => sum + (s.cantidad || 0), 0);
    const ingresosMXN = pSales.reduce((sum, s) => sum + (s.ingresoTotalMXN || 0), 0);
    const cogsMXN = pSales.reduce((sum, s) => sum + (s.costoUnidadesVendidasMXN || 0), 0);
    const gananciaMXN = pSales.reduce((sum, s) => sum + (s.gananciaVentaMXN || 0), 0);
    const margenPromedioPct = ingresosMXN > 0 ? (gananciaMXN / ingresosMXN) * 100 : 0;

    const sales30d = pSales.filter(
      (s) => getDateKeyInTz(s.fecha, timeZone) >= thirtyDaysAgoKey
    );
    const unidadesVendidas30d = sales30d.reduce((sum, s) => sum + (s.cantidad || 0), 0);
    const velocidadDiaria30d = unidadesVendidas30d / 30;
    const diasCoberturaStock =
      stockActual > 0 && velocidadDiaria30d > 0
        ? Math.round(stockActual / velocidadDiaria30d)
        : null;

    const ultimaVentaKey = pSales.reduce((max, s) => {
      const k = getDateKeyInTz(s.fecha, timeZone);
      return k > max ? k : max;
    }, '');
    const diasDesdeUltimaVenta = ultimaVentaKey ? diffDays(ultimaVentaKey, todayKey) : null;

    const stockMinimo = p.stockMinimo ?? defaultMinStock;
    const margenEstimadoPrecioSugeridoPct =
      precioSugerido > 0 && costoSiguienteLoteFifoMXN > 0
        ? ((precioSugerido - costoSiguienteLoteFifoMXN) / precioSugerido) * 100
        : null;

    const badges: string[] = [];
    if (unidadesVendidas >= 5) badges.push('🔥');
    if (margenPromedioPct >= 35 || gananciaMXN > 1000) badges.push('💰');
    if (badges.length < 2 && pSales.length >= 2) badges.push('↗');
    if (badges.length < 2 && stockActual > 0 && pSales.length === 0) badges.push('⚠');

    return {
      ...sanitizeProductForAgent(p),
      categoriaNombre: categoryMap.get(p.categoriaId) ?? 'Sin categoría',
      stockActual,
      lotesActivos: activeBatches.length,
      costoPromedioRealMXN: round2(costoPromedioRealMXN),
      costoSiguienteLoteFifoMXN: round2(costoSiguienteLoteFifoMXN),
      valorStockCostoMXN: round2(valorStockCostoMXN),
      valorPotencialVentaMXN: round2(valorPotencialVentaMXN),
      margenEstimadoPrecioSugeridoPct:
        margenEstimadoPrecioSugeridoPct !== null ? round2(margenEstimadoPrecioSugeridoPct) : null,
      unidadesVendidas,
      unidadesVendidas30d,
      velocidadDiaria30d: round2(velocidadDiaria30d),
      diasCoberturaStock,
      ingresosMXN: round2(ingresosMXN),
      cogsMXN: round2(cogsMXN),
      gananciaMXN: round2(gananciaMXN),
      margenPromedioPct: round2(margenPromedioPct),
      ultimaVenta: ultimaVentaKey || null,
      diasDesdeUltimaVenta,
      alertaStockBajo: !p.archivado && stockActual <= stockMinimo,
      insignias: badges.slice(0, 2),
    };
  });

  const activos = productosAnalizados.filter((p) => !p.archivado);
  const stockBajo = activos
    .filter((p) => p.stockActual > 0 && p.alertaStockBajo)
    .sort((a, b) => a.stockActual - b.stockActual);
  const agotados = activos.filter((p) => p.stockActual === 0);
  const stockLentoOSinMovimiento = activos
    .filter(
      (p) =>
        p.stockActual > 0 &&
        (p.unidadesVendidas === 0 || (p.diasDesdeUltimaVenta ?? 0) >= 30)
    )
    .sort((a, b) => b.valorStockCostoMXN - a.valorStockCostoMXN);

  const topProductosPorGanancia = [...activos]
    .filter((p) => p.unidadesVendidas > 0)
    .sort((a, b) => b.gananciaMXN - a.gananciaMXN || b.unidadesVendidas - a.unidadesVendidas)
    .slice(0, 15);

  const topProductosPorUnidades = [...activos]
    .filter((p) => p.unidadesVendidas > 0)
    .sort((a, b) => b.unidadesVendidas - a.unidadesVendidas || b.ingresosMXN - a.ingresosMXN)
    .slice(0, 15);

  // --- 6. Registros filtrados para lectura completa ---
  const from = options.from;
  const to = options.to;
  const limit =
    typeof options.limit === 'number' && options.limit > 0
      ? Math.min(options.limit, 2000)
      : undefined;

  const sliceLimit = <T>(arr: T[]): T[] => (limit ? arr.slice(0, limit) : arr);

  const filteredSales = sliceLimit(
    filterByDateRange(
      [...raw.sales].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')),
      from,
      to,
      timeZone
    )
  ).map((s) => ({
    ...s,
    productoNombre: productMap.get(s.productoId)?.nombre ?? 'Producto eliminado',
  }));

  const filteredBatches = sliceLimit(
    filterByDateRange(
      [...raw.batches].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')),
      from,
      to,
      timeZone
    )
  ).map((b) => ({
    ...b,
    productoNombre: productMap.get(b.productoId)?.nombre ?? 'Producto eliminado',
    diasEnInventario: diffDays(getDateKeyInTz(b.fecha, timeZone), todayKey),
    porcentajeVendido:
      b.cantidadComprada > 0
        ? round2(((b.cantidadComprada - b.cantidadDisponible) / b.cantidadComprada) * 100)
        : 0,
  }));

  const filteredExpenses = sliceLimit(
    filterByDateRange(
      [...raw.expenses].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')),
      from,
      to,
      timeZone
    )
  );

  const filteredAdjustments = sliceLimit(
    filterByDateRange(
      [...raw.adjustments].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')),
      from,
      to,
      timeZone
    )
  ).map((a: InventoryAdjustment) => ({
    ...a,
    productoNombre: productMap.get(a.productoId)?.nombre ?? 'Producto eliminado',
  }));

  const payload: Record<string, unknown> = {
    meta: {
      generadoEn: now.toISOString(),
      fechaLocal: todayKey,
      timeZone,
      monedaContableBase: 'MXN',
      monedaVisualizacion: raw.settings.displayCurrency ?? 'MXN',
      tipoCambioUSD: raw.settings.exchangeRate ?? 20,
      filtrosAplicados: {
        desde: from ?? null,
        hasta: to ?? null,
        limit: limit ?? null,
      },
    },
    negocio: {
      id: raw.business.id,
      nombre: raw.settings.businessName || raw.business.nombre,
      createdAt: raw.business.createdAt,
      vitrinaPublica: raw.settings.vitrina
        ? {
            activa: Boolean(raw.settings.vitrina.activa),
            slug: raw.settings.vitrina.slug ?? null,
          }
        : { activa: false, slug: null },
    },
    resumenEjecutivo: {
      hoy,
      ultimos7Dias,
      mesActual,
      historico: {
        ...historicoBase,
        totalInvertidoComprasMXN: round2(totalInvertidoComprasMXN),
        gastosExtraComprasMXN: round2(gastosExtraComprasMXN),
        perdidasAjustesInventarioMXN: round2(perdidasAjustesMXN),
        roiSobreEgresosPct: round2(roiHistoricoPct),
      },
    },
    inventarioYAlertas: {
      productosActivos: activos.length,
      productosArchivados: productosAnalizados.length - activos.length,
      lotesTotales: raw.batches.length,
      lotesConExistencia: raw.batches.filter((b) => (b.cantidadDisponible || 0) > 0).length,
      unidadesTotalesEnStock,
      valorInventarioCostoRealMXN: round2(valorInventarioCostoMXN),
      valorInventarioPrecioSugeridoMXN: round2(valorInventarioVentaEstimadoMXN),
      gananciaPotencialStockMXN: round2(
        Math.max(0, valorInventarioVentaEstimadoMXN - valorInventarioCostoMXN)
      ),
      conteoAlertas: {
        stockBajo: stockBajo.length,
        agotados: agotados.length,
        stockLentoOSinMovimiento: stockLentoOSinMovimiento.length,
      },
      stockBajo,
      agotados,
      stockLentoOSinMovimiento,
    },
    topProductosPorGanancia,
    topProductosPorUnidades,
    desgloseMensual,
    ultimos30Dias,
    gastosPorCategoria,
  };

  if (options.includeRecords !== false) {
    payload.registros = {
      categories: raw.categories,
      products: productosAnalizados,
      batches: filteredBatches,
      sales: filteredSales,
      expenses: filteredExpenses,
      adjustments: filteredAdjustments,
    };
  }

  return payload;
}
