import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBusinessPayload, getDateKeyInTz } from './analytics';
import { BusinessRawData } from './types';

function makeFixture(): BusinessRawData {
  return {
    business: {
      id: 'default',
      nombre: 'Tienda Demo',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    settings: {
      businessName: 'Tienda Demo',
      displayCurrency: 'MXN',
      exchangeRate: 20,
      defaultMinStock: 2,
      timeZone: 'America/Mexico_City',
    },
    categories: [
      { id: 'c1', nombre: 'Audio', archived: false, createdAt: '2026-01-01T00:00:00.000Z' },
    ],
    products: [
      {
        id: 'p1',
        nombre: 'Audífonos Pro',
        categoriaId: 'c1',
        precioSugerido: 500,
        stockMinimo: 2,
        imagen: 'data:image/png;base64,AAAA',
        archivado: false,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'p2',
        nombre: 'Cable Lento',
        categoriaId: 'c1',
        precioSugerido: 200,
        stockMinimo: 2,
        archivado: false,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    batches: [
      {
        id: 'L-1',
        productoId: 'p1',
        cantidadComprada: 10,
        cantidadDisponible: 2,
        costoProductoUnitarioMXN: 200,
        costoProductosMXN: 2000,
        gastosDeCompra: [{ id: 'g1', nombre: 'Envío', montoMXN: 500 }],
        costoTotalMXN: 2500,
        costoUnitarioRealMXN: 250,
        fecha: '2026-12-01',
        esInventarioInicial: false,
        locked: true,
        createdAt: '2026-12-01T10:00:00.000Z',
      },
      {
        id: 'L-2',
        productoId: 'p2',
        cantidadComprada: 5,
        cantidadDisponible: 5,
        costoProductoUnitarioMXN: 80,
        costoProductosMXN: 400,
        gastosDeCompra: [],
        costoTotalMXN: 400,
        costoUnitarioRealMXN: 80,
        fecha: '2026-10-01',
        esInventarioInicial: false,
        locked: false,
        createdAt: '2026-10-01T10:00:00.000Z',
      },
    ],
    sales: [
      {
        id: 'V-1',
        productoId: 'p1',
        cantidad: 3,
        precioVentaUnitarioMXN: 500,
        ingresoTotalMXN: 1500,
        asignacionesLotes: [{ loteId: 'L-1', cantidadTomada: 3, costoUnitarioLoteSnapshotMXN: 250 }],
        costoUnidadesVendidasMXN: 750,
        gastosDeVenta: [{ id: 'sv1', nombre: 'Comisión', montoMXN: 50 }],
        gastosDeVentaTotalMXN: 50,
        gananciaVentaMXN: 700,
        margenPorcentaje: 46.67,
        fecha: '2026-12-08T18:00:00.000Z',
        metodoAsignacion: 'FIFO',
        estado: 'confirmada',
        createdAt: '2026-12-08T18:00:00.000Z',
      },
      {
        id: 'V-2',
        productoId: 'p1',
        cantidad: 1,
        precioVentaUnitarioMXN: 500,
        ingresoTotalMXN: 500,
        asignacionesLotes: [{ loteId: 'L-1', cantidadTomada: 1, costoUnitarioLoteSnapshotMXN: 250 }],
        costoUnidadesVendidasMXN: 250,
        gastosDeVenta: [],
        gastosDeVentaTotalMXN: 0,
        gananciaVentaMXN: 250,
        margenPorcentaje: 50,
        fecha: '2026-12-08T19:00:00.000Z',
        metodoAsignacion: 'FIFO',
        estado: 'cancelada',
        createdAt: '2026-12-08T19:00:00.000Z',
      },
    ],
    expenses: [
      {
        id: 'G-1',
        concepto: 'Anuncios',
        categoria: 'marketing',
        montoMXN: 200,
        fecha: '2026-12-08',
        esRecurrente: false,
        createdAt: '2026-12-08T15:00:00.000Z',
      },
    ],
    adjustments: [],
  };
}

test('getDateKeyInTz respeta zona horaria America/Mexico_City', () => {
  // 2026-12-09T03:00:00Z son las 21:00 del 2026-12-08 en CDMX (UTC-6)
  assert.equal(getDateKeyInTz('2026-12-09T03:00:00.000Z', 'America/Mexico_City'), '2026-12-08');
  assert.equal(getDateKeyInTz('2026-12-08', 'America/Mexico_City'), '2026-12-08');
});

test('buildBusinessPayload calcula KPIs, alertas, stock bajo y limpia data URIs', () => {
  const payload = buildBusinessPayload(makeFixture(), {
    now: new Date('2026-12-08T20:00:00.000Z'),
    timeZone: 'America/Mexico_City',
    includeRecords: true,
  }) as any;

  assert.equal(payload.resumenEjecutivo.hoy.ingresosMXN, 1500);
  assert.equal(payload.resumenEjecutivo.hoy.cogsMXN, 750);
  assert.equal(payload.resumenEjecutivo.hoy.gastosVentaMXN, 50);
  assert.equal(payload.resumenEjecutivo.hoy.gastosOperativosMXN, 200);
  assert.equal(payload.resumenEjecutivo.hoy.gananciaNetaMXN, 500);
  assert.equal(payload.resumenEjecutivo.hoy.ventasCanceladas, 1);

  assert.equal(payload.inventarioYAlertas.unidadesTotalesEnStock, 7);
  assert.equal(payload.inventarioYAlertas.valorInventarioCostoRealMXN, 2 * 250 + 5 * 80);
  assert.equal(payload.inventarioYAlertas.conteoAlertas.stockBajo, 1);
  assert.equal(payload.inventarioYAlertas.stockBajo[0].id, 'p1');
  assert.equal(payload.inventarioYAlertas.conteoAlertas.stockLentoOSinMovimiento, 1);
  assert.equal(payload.inventarioYAlertas.stockLentoOSinMovimiento[0].id, 'p2');

  const p1 = payload.registros.products.find((p: any) => p.id === 'p1');
  assert.equal(p1.tieneImagen, true);
  assert.equal(p1.imagenUrl, null);
});

test('buildBusinessPayload ordena lotes agotados por fecha al estimar costo promedio', () => {
  const fixture = makeFixture();
  fixture.batches = [
    {
      ...fixture.batches[0],
      id: 'L-NUEVO-AGOTADO',
      cantidadDisponible: 0,
      costoUnitarioRealMXN: 310,
      fecha: '2026-12-07',
    },
    {
      ...fixture.batches[0],
      id: 'L-VIEJO-AGOTADO',
      cantidadDisponible: 0,
      costoUnitarioRealMXN: 180,
      fecha: '2026-11-01',
    },
  ];

  const payload = buildBusinessPayload(fixture, {
    now: new Date('2026-12-08T20:00:00.000Z'),
    timeZone: 'America/Mexico_City',
    includeRecords: true,
  }) as any;

  const p1 = payload.registros.products.find((p: any) => p.id === 'p1');
  assert.equal(p1.stockActual, 0);
  assert.equal(p1.costoPromedioRealMXN, 310);
});
