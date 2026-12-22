import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeChannelsBlock,
  computeInventoryHealthBlock,
  computeKpisBlock,
  computeMonthlyBreakdownBlock,
  computeTopProductsBlock,
  executeTool,
  type AgentContextSnapshot,
} from './agentEngine';
import type { AppSettings, OperatingExpense, Product, PurchaseBatch, Sale } from '../types';

const settings: AppSettings = {
  businessName: 'Margen Test',
  displayCurrency: 'MXN',
  exchangeRate: 20,
  inventoryViewMode: 'grouped',
  defaultMinStock: 2,
  timeZone: 'America/Mexico_City',
  salesChannels: ['Instagram', 'WhatsApp', 'Tienda'],
};

const products: Product[] = [
  {
    id: 'p1',
    nombre: 'Teclado K6',
    categoriaId: 'c1',
    precioSugerido: 1000,
    stockMinimo: 2,
    archivado: false,
    createdAt: '2026-01-01',
  },
  {
    id: 'p2',
    nombre: 'Mouse Pro',
    categoriaId: 'c1',
    precioSugerido: 500,
    stockMinimo: 3,
    archivado: false,
    createdAt: '2026-01-01',
  },
];

const batches: PurchaseBatch[] = [
  {
    id: 'L-1',
    productoId: 'p1',
    cantidadComprada: 5,
    cantidadDisponible: 2,
    costoProductoUnitarioMXN: 500,
    costoProductosMXN: 2500,
    gastosDeCompra: [],
    costoTotalMXN: 2500,
    costoUnitarioRealMXN: 500,
    fecha: '2026-12-01',
    esInventarioInicial: false,
    locked: true,
    createdAt: '2026-12-01T10:00:00Z',
  },
  {
    id: 'L-2',
    productoId: 'p2',
    cantidadComprada: 4,
    cantidadDisponible: 0,
    costoProductoUnitarioMXN: 200,
    costoProductosMXN: 800,
    gastosDeCompra: [],
    costoTotalMXN: 800,
    costoUnitarioRealMXN: 200,
    fecha: '2026-12-01',
    esInventarioInicial: false,
    locked: true,
    createdAt: '2026-12-01T10:00:00Z',
  },
];

const sales: Sale[] = [
  {
    id: 'V-1',
    productoId: 'p1',
    cantidad: 2,
    precioVentaUnitarioMXN: 1000,
    ingresoTotalMXN: 2000,
    asignacionesLotes: [{ loteId: 'L-1', cantidadTomada: 2, costoUnitarioLoteSnapshotMXN: 500 }],
    costoUnidadesVendidasMXN: 1000,
    gastosDeVenta: [{ id: 'e1', nombre: 'Envío', montoMXN: 100 }],
    gastosDeVentaTotalMXN: 100,
    gananciaVentaMXN: 900,
    margenPorcentaje: 45,
    fecha: '2026-12-10T12:00:00Z',
    metodoAsignacion: 'FIFO',
    estado: 'confirmada',
    canalVenta: 'Instagram',
    createdAt: '2026-12-10T12:00:00Z',
  },
  {
    id: 'V-2',
    productoId: 'p2',
    cantidad: 1,
    precioVentaUnitarioMXN: 500,
    ingresoTotalMXN: 500,
    asignacionesLotes: [{ loteId: 'L-2', cantidadTomada: 1, costoUnitarioLoteSnapshotMXN: 200 }],
    costoUnidadesVendidasMXN: 200,
    gastosDeVenta: [],
    gastosDeVentaTotalMXN: 0,
    gananciaVentaMXN: 300,
    margenPorcentaje: 60,
    fecha: '2026-12-11T12:00:00Z',
    metodoAsignacion: 'FIFO',
    estado: 'confirmada',
    canalVenta: 'WhatsApp',
    createdAt: '2026-12-11T12:00:00Z',
  },
  {
    id: 'V-3',
    productoId: 'p1',
    cantidad: 1,
    precioVentaUnitarioMXN: 1000,
    ingresoTotalMXN: 1000,
    asignacionesLotes: [{ loteId: 'L-1', cantidadTomada: 1, costoUnitarioLoteSnapshotMXN: 500 }],
    costoUnidadesVendidasMXN: 500,
    gastosDeVenta: [],
    gastosDeVentaTotalMXN: 0,
    gananciaVentaMXN: 500,
    margenPorcentaje: 50,
    fecha: '2026-12-12T12:00:00Z',
    metodoAsignacion: 'FIFO',
    estado: 'cancelada',
    canalVenta: 'Instagram',
    createdAt: '2026-12-12T12:00:00Z',
  },
];

const operatingExpenses: OperatingExpense[] = [
  {
    id: 'G-1',
    concepto: 'Publicidad',
    categoria: 'marketing',
    montoMXN: 200,
    fecha: '2026-12-05',
    esRecurrente: false,
    createdAt: '2026-12-05T12:00:00Z',
  },
];

const ctx: AgentContextSnapshot = {
  settings,
  products,
  batches,
  sales,
  operatingExpenses,
  now: new Date('2026-12-18T12:00:00Z'),
};

test('computeKpisBlock calcula totales netos exactos excluyendo ventas canceladas', () => {
  const kpis = computeKpisBlock(ctx, 'mes');
  assert.equal(kpis.ingresosMXN, 2500);
  assert.equal(kpis.cogsMXN, 1200);
  assert.equal(kpis.gastosVentaMXN, 100);
  assert.equal(kpis.gastosOperativosMXN, 200);
  assert.equal(kpis.gananciaNetaMXN, 1000);
  assert.equal(kpis.margenNetoPct, 40);
  assert.equal(kpis.numVentas, 2);
  assert.equal(kpis.unidadesVendidas, 3);
});

test('computeChannelsBlock agrupa y ordena canales por ganancia y participación', () => {
  const channels = computeChannelsBlock(ctx, 'todo');
  assert.equal(channels.totalIngresosMXN, 2500);
  assert.equal(channels.rows.length, 2);
  assert.equal(channels.rows[0].canal, 'Instagram');
  assert.equal(channels.rows[0].gananciaMXN, 900);
  assert.equal(channels.rows[0].participacionPct, 80);
  assert.equal(channels.rows[1].canal, 'WhatsApp');
  assert.equal(channels.rows[1].participacionPct, 20);
});

test('computeInventoryHealthBlock detecta agotados, stock bajo y valor FIFO', () => {
  const inv = computeInventoryHealthBlock(ctx);
  assert.equal(inv.productosActivos, 2);
  assert.equal(inv.totalUnidades, 2);
  assert.equal(inv.valorInventarioMXN, 1000);
  assert.equal(inv.agotados.length, 1);
  assert.equal(inv.agotados[0].nombre, 'Mouse Pro');
  assert.equal(inv.stockBajo.length, 1);
  assert.equal(inv.stockBajo[0].nombre, 'Teclado K6');
});

test('computeTopProductsBlock y computeMonthlyBreakdownBlock devuelven cifras consistentes', () => {
  const top = computeTopProductsBlock(ctx, 'ganancia', 5, 'todo');
  assert.equal(top.rows[0].nombre, 'Teclado K6');
  assert.equal(top.rows[0].gananciaMXN, 900);

  const monthly = computeMonthlyBreakdownBlock(ctx, 3);
  assert.equal(monthly.rows.length, 1);
  assert.equal(monthly.rows[0].mes, '2026-12');
  assert.equal(monthly.rows[0].gananciaNetaMXN, 1000);
});

test('propose_sale guarda ubicacion en el campo GPS y separado de notas', () => {
  const { response, block } = executeTool(
    'propose_sale',
    {
      productoNombre: 'Teclado K6',
      cantidad: 1,
      precioUnitarioMXN: 1000,
      canalVenta: 'whatsapp',
      ubicacion: 'Plaza Patria, Zapopan',
      notas: 'Cliente frecuente',
    },
    ctx
  );

  assert.equal(response.ok, true);
  assert.ok(block && block.type === 'action_proposal' && block.payload.kind === 'sale');
  assert.equal(block.payload.canalVenta, 'WhatsApp');
  assert.equal(block.payload.ubicacion, 'Plaza Patria, Zapopan');
  assert.equal(block.payload.notas, 'Cliente frecuente');
});
