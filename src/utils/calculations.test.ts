import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFinancialChartPoints,
  calculateFifoAllocation,
  computeFinancialTotals,
  getLocalDateKey,
  getPeriodTotals,
} from './calculations';
import type { OperatingExpense, PurchaseBatch, Sale } from '../types';

function makeBatch(overrides: Partial<PurchaseBatch>): PurchaseBatch {
  return {
    id: 'L-1',
    productoId: 'p1',
    cantidadComprada: 10,
    cantidadDisponible: 10,
    costoProductoUnitarioMXN: 100,
    costoProductosMXN: 1000,
    gastosDeCompra: [],
    costoTotalMXN: 1000,
    costoUnitarioRealMXN: 100,
    fecha: '2026-12-01',
    esInventarioInicial: false,
    locked: false,
    createdAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

function makeSale(overrides: Partial<Sale>): Sale {
  return {
    id: 'V-1',
    productoId: 'p1',
    cantidad: 1,
    precioVentaUnitarioMXN: 500,
    ingresoTotalMXN: 500,
    asignacionesLotes: [],
    costoUnidadesVendidasMXN: 200,
    gastosDeVenta: [],
    gastosDeVentaTotalMXN: 0,
    gananciaVentaMXN: 300,
    margenPorcentaje: 60,
    fecha: '2026-12-08',
    metodoAsignacion: 'FIFO',
    estado: 'confirmada',
    createdAt: '2026-12-08T12:00:00.000Z',
    ...overrides,
  };
}

test('calculateFifoAllocation consume el lote más antiguo primero y prorratea costo real', () => {
  const batches: PurchaseBatch[] = [
    makeBatch({
      id: 'L-NEW',
      fecha: '2026-12-05',
      cantidadDisponible: 5,
      costoUnitarioRealMXN: 300,
    }),
    makeBatch({
      id: 'L-OLD',
      fecha: '2026-12-01',
      cantidadDisponible: 2,
      costoUnitarioRealMXN: 250,
    }),
  ];

  const res = calculateFifoAllocation('p1', 4, batches);
  assert.equal(res.allocatedQuantity, 4);
  assert.equal(res.hasInsufficientStock, false);
  assert.equal(res.cogsMXN, 2 * 250 + 2 * 300);
  assert.deepEqual(
    res.allocations.map((a) => ({ id: a.loteId, qty: a.cantidadTomada })),
    [
      { id: 'L-OLD', qty: 2 },
      { id: 'L-NEW', qty: 2 },
    ]
  );
});

test('calculateFifoAllocation limita al stock disponible cuando falta inventario', () => {
  const batches = [makeBatch({ id: 'L-1', cantidadDisponible: 3, costoUnitarioRealMXN: 120 })];
  const res = calculateFifoAllocation('p1', 10, batches);

  assert.equal(res.allocatedQuantity, 3);
  assert.equal(res.totalAvailableStock, 3);
  assert.equal(res.hasInsufficientStock, true);
  assert.equal(res.cogsMXN, 360);
});

test('computeFinancialTotals descuenta COGS, gastos de venta y operativos sin contar canceladas', () => {
  const sales: Sale[] = [
    makeSale({
      id: 'V-OK',
      ingresoTotalMXN: 1500,
      costoUnidadesVendidasMXN: 750,
      gastosDeVentaTotalMXN: 50,
      gananciaVentaMXN: 700,
      estado: 'confirmada',
    }),
    makeSale({
      id: 'V-CANCEL',
      ingresoTotalMXN: 500,
      costoUnidadesVendidasMXN: 250,
      gastosDeVentaTotalMXN: 25,
      gananciaVentaMXN: 225,
      estado: 'cancelada',
    }),
  ];
  const expenses: OperatingExpense[] = [
    {
      id: 'G-1',
      concepto: 'Publicidad',
      categoria: 'marketing',
      montoMXN: 200,
      fecha: '2026-12-08',
      esRecurrente: false,
      createdAt: '2026-12-08T10:00:00.000Z',
    },
  ];

  const totals = computeFinancialTotals(sales, expenses);
  assert.equal(totals.ingresosMXN, 1500);
  assert.equal(totals.cogsMXN, 750);
  assert.equal(totals.gastosDeVentaMXN, 50);
  assert.equal(totals.gastosOperativosMXN, 200);
  assert.equal(totals.gastoMXN, 1000);
  assert.equal(totals.gananciaMXN, 500);
  assert.equal(totals.ventasCount, 1);
  assert.equal(Math.round(totals.margenPct * 100) / 100, 33.33);
});

test('getPeriodTotals y buildFinancialChartPoints mantienen consistencia en gastos de venta', () => {
  const ref = new Date(2026, 11, 8, 12, 0, 0);
  const todayKey = getLocalDateKey(ref);

  const sales: Sale[] = [
    makeSale({
      id: 'V-TODAY',
      fecha: todayKey,
      ingresoTotalMXN: 1000,
      costoUnidadesVendidasMXN: 400,
      gastosDeVentaTotalMXN: 100,
      gananciaVentaMXN: 500,
    }),
  ];
  const expenses: OperatingExpense[] = [
    {
      id: 'G-TODAY',
      concepto: 'Renta',
      categoria: 'renta',
      montoMXN: 150,
      fecha: todayKey,
      esRecurrente: true,
      createdAt: '2026-12-08T10:00:00.000Z',
    },
  ];

  const dayTotals = getPeriodTotals(sales, expenses, 'dia', ref);
  const chart = buildFinancialChartPoints(sales, expenses, 'dia', ref);
  const todayPoint = chart[chart.length - 1];

  assert.equal(dayTotals.gastoMXN, 650);
  assert.equal(dayTotals.gananciaMXN, 350);
  assert.equal(todayPoint.ingresos, dayTotals.ingresosMXN);
  assert.equal(todayPoint.gastos, dayTotals.gastoMXN);
  assert.equal(todayPoint.gananciaReal, dayTotals.gananciaMXN);
});
