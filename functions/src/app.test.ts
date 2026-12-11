import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import { AddressInfo } from 'node:net';
import { createMargenApiApp, MargenDataStore } from './app';
import { AgentApiKeyRecord, ApiKeyIndexDoc, Business, BusinessRawData } from './types';

function makeMockStore(token: string, scopeBiz: string = 'all'): MargenDataStore {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const businesses: Business[] = [
    { id: 'default', nombre: 'Principal', createdAt: '2026-01-01T00:00:00Z' },
    { id: 'b-2', nombre: 'Secundario', createdAt: '2026-02-01T00:00:00Z' },
  ];

  const keyDoc: AgentApiKeyRecord = {
    id: 'key-1',
    name: 'Agente Test',
    prefix: 'mg_live_test',
    tokenHash,
    businessId: scopeBiz,
    active: true,
    createdAt: '2026-12-08T00:00:00Z',
  };
  const indexDoc: ApiKeyIndexDoc = {
    uid: 'user-1',
    keyId: 'key-1',
    businessId: scopeBiz,
    active: true,
    createdAt: '2026-12-08T00:00:00Z',
  };

  return {
    async getApiKeyIndex(hash) {
      return hash === tokenHash ? indexDoc : null;
    },
    async getUserApiKey(uid, keyId) {
      return uid === 'user-1' && keyId === 'key-1' ? keyDoc : null;
    },
    async touchApiKeyLastUsed() {},
    async getUserProfile() {
      return { activeBusinessId: 'default' };
    },
    async listBusinesses() {
      return businesses;
    },
    async getBusinessRawData(_uid, business): Promise<BusinessRawData> {
      return {
        business,
        settings: { businessName: business.nombre, displayCurrency: 'MXN', exchangeRate: 20 },
        categories: [],
        products: [
          {
            id: `prod-${business.id}`,
            nombre: `Producto ${business.nombre}`,
            categoriaId: 'cat-general',
            stockMinimo: 2,
            archivado: false,
            createdAt: '2026-12-01T00:00:00Z',
          },
        ],
        batches: [],
        sales: [],
        expenses: [],
        adjustments: [],
      };
    },
  };
}

async function withServer(
  store: MargenDataStore,
  fn: (baseUrl: string) => Promise<void>
) {
  const app = createMargenApiApp(store);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
}

test('API rechaza sin token, acepta token válido y respeta alcance por negocio', async () => {
  const validToken = 'mg_live_secret_123';
  await withServer(makeMockStore(validToken, 'default'), async (baseUrl) => {
    const health = await fetch(`${baseUrl}/v1/health`).then((r) => r.json());
    assert.equal(health.ok, true);

    const pna = await fetch(`${baseUrl}/v1/me`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://gen-lang-client-0483115644.web.app',
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'authorization',
        'Access-Control-Request-Private-Network': 'true',
      },
    });
    assert.equal(pna.headers.get('access-control-allow-private-network'), 'true');

    const noAuth = await fetch(`${baseUrl}/v1/full`);
    assert.equal(noAuth.status, 401);

    const badAuth = await fetch(`${baseUrl}/v1/full`, {
      headers: { Authorization: 'Bearer wrong' },
    });
    assert.equal(badAuth.status, 401);

    const forbiddenBiz = await fetch(`${baseUrl}/v1/full?businessId=b-2`, {
      headers: { Authorization: `Bearer ${validToken}` },
    });
    assert.equal(forbiddenBiz.status, 403);

    const okRes = await fetch(`${baseUrl}/v1/full`, {
      headers: { Authorization: `Bearer ${validToken}` },
    });
    assert.equal(okRes.status, 200);
    const body = (await okRes.json()) as any;
    assert.equal(body.negocio.id, 'default');
    assert.equal(body.registros.products[0].id, 'prod-default');
  });
});

test('API con alcance all soporta allBusinesses=true y OpenAPI', async () => {
  const validToken = 'mg_live_all_456';
  await withServer(makeMockStore(validToken, 'all'), async (baseUrl) => {
    const openApi = await fetch(`${baseUrl}/v1/openapi.json`).then((r) => r.json()) as any;
    assert.equal(openApi.openapi, '3.1.0');
    assert.ok(openApi.paths['/v1/full']);

    const res = await fetch(`${baseUrl}/v1/summary?allBusinesses=true`, {
      headers: { Authorization: `Bearer ${validToken}` },
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as any;
    assert.equal(body.meta.totalNegocios, 2);
    assert.equal(body.negocios[1].negocio.id, 'b-2');
  });
});

test('Rutas acotadas usan lectura selectiva de colecciones cuando está disponible', async () => {
  const validToken = 'mg_live_selective_789';
  const calls: string[][] = [];
  const baseStore = makeMockStore(validToken, 'default');
  const selectiveStore: MargenDataStore = {
    ...baseStore,
    async getBusinessCollections(uid, business, collections) {
      calls.push([...collections]);
      const raw = await baseStore.getBusinessRawData(uid, business);
      return {
        ...raw,
        sales: [
          {
            id: 'V-CONF',
            productoId: 'prod-default',
            cantidad: 1,
            precioVentaUnitarioMXN: 100,
            ingresoTotalMXN: 100,
            asignacionesLotes: [],
            costoUnidadesVendidasMXN: 50,
            gastosDeVenta: [],
            gastosDeVentaTotalMXN: 0,
            gananciaVentaMXN: 50,
            margenPorcentaje: 50,
            fecha: '2026-12-08',
            metodoAsignacion: 'FIFO',
            estado: 'confirmada',
            createdAt: '2026-12-08T10:00:00Z',
          },
          {
            id: 'V-CANC',
            productoId: 'prod-default',
            cantidad: 1,
            precioVentaUnitarioMXN: 100,
            ingresoTotalMXN: 100,
            asignacionesLotes: [],
            costoUnidadesVendidasMXN: 50,
            gastosDeVenta: [],
            gastosDeVentaTotalMXN: 0,
            gananciaVentaMXN: 50,
            margenPorcentaje: 50,
            fecha: '2026-12-08',
            metodoAsignacion: 'FIFO',
            estado: 'cancelada',
            createdAt: '2026-12-08T11:00:00Z',
          },
        ],
      };
    },
  };

  await withServer(selectiveStore, async (baseUrl) => {
    const salesRes = await fetch(`${baseUrl}/v1/sales?estado=confirmada`, {
      headers: { Authorization: `Bearer ${validToken}` },
    });
    assert.equal(salesRes.status, 200);
    const body = (await salesRes.json()) as any;
    assert.equal(body.count, 1);
    assert.equal(body.sales[0].id, 'V-CONF');
    assert.deepEqual(calls[0], ['settings', 'sales']);
  });
});
