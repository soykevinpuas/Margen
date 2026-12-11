import crypto from 'node:crypto';
import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import { App, getApps, initializeApp } from 'firebase-admin/app';
import { Firestore, getFirestore } from 'firebase-admin/firestore';
import {
  buildBusinessPayload,
  filterByDateRange,
  resolveTimeZone,
  sanitizeProductForAgent,
} from './analytics';
import { buildOpenApiSpec } from './openapi';
import {
  AgentApiKeyRecord,
  ApiKeyIndexDoc,
  AppSettings,
  Business,
  BusinessRawData,
  Category,
  InventoryAdjustment,
  OperatingExpense,
  Product,
  PurchaseBatch,
  Sale,
  UserProfile,
} from './types';

export const FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID || 'ai-studio-margen-57f36e98-8ebe-42f2-ae03-681187c7fc99';

export type BusinessCollectionKey =
  | 'settings'
  | 'categories'
  | 'products'
  | 'batches'
  | 'sales'
  | 'expenses'
  | 'adjustments';

/** Abstracción mínima del lector Firestore para permitir pruebas unitarias sin emulador */
export interface MargenDataStore {
  getApiKeyIndex(tokenHash: string): Promise<ApiKeyIndexDoc | null>;
  getUserApiKey(uid: string, keyId: string): Promise<AgentApiKeyRecord | null>;
  touchApiKeyLastUsed(uid: string, keyId: string, isoTimestamp: string): Promise<void>;
  getUserProfile(uid: string): Promise<UserProfile | null>;
  listBusinesses(uid: string): Promise<Business[]>;
  getBusinessRawData(uid: string, business: Business): Promise<BusinessRawData>;
  getBusinessCollections?(
    uid: string,
    business: Business,
    collections: BusinessCollectionKey[]
  ): Promise<BusinessRawData>;
}

interface AuthenticatedRequest extends Request {
  authContext?: {
    uid: string;
    keyId: string;
    keyScopeBusinessId: string;
  };
}

/** Obtiene o inicializa la instancia de Firestore nombrada para Margen */
export function getDefaultFirestore(): Firestore {
  const app: App = getApps().length > 0 ? getApps()[0] : initializeApp();
  return getFirestore(app, FIRESTORE_DATABASE_ID);
}

/** Implementación oficial de MargenDataStore sobre Firebase Admin Firestore */
export function createFirestoreDataStore(db: Firestore = getDefaultFirestore()): MargenDataStore {
  return {
    async getApiKeyIndex(tokenHash: string) {
      const snap = await db.doc(`apiKeyIndex/${tokenHash}`).get();
      return snap.exists ? (snap.data() as ApiKeyIndexDoc) : null;
    },

    async getUserApiKey(uid: string, keyId: string) {
      const snap = await db.doc(`users/${uid}/apiKeys/${keyId}`).get();
      return snap.exists ? (snap.data() as AgentApiKeyRecord) : null;
    },

    async touchApiKeyLastUsed(uid: string, keyId: string, isoTimestamp: string) {
      await db.doc(`users/${uid}/apiKeys/${keyId}`).set(
        { lastUsedAt: isoTimestamp },
        { merge: true }
      );
    },

    async getUserProfile(uid: string) {
      const snap = await db.doc(`users/${uid}/profile/main`).get();
      return snap.exists ? (snap.data() as UserProfile) : null;
    },

    async listBusinesses(uid: string) {
      const snap = await db.collection(`users/${uid}/businesses`).get();
      return snap.docs.map((d) => ({ ...(d.data() as Business), id: d.id }));
    },

    async getBusinessRawData(uid: string, business: Business) {
      return this.getBusinessCollections!(uid, business, [
        'settings',
        'categories',
        'products',
        'batches',
        'sales',
        'expenses',
        'adjustments',
      ]);
    },

    async getBusinessCollections(
      uid: string,
      business: Business,
      collections: BusinessCollectionKey[]
    ) {
      const base = `users/${uid}/businesses/${business.id}`;
      const wanted = new Set(collections);

      const [
        settingsSnap,
        categoriesSnap,
        productsSnap,
        batchesSnap,
        salesSnap,
        expensesSnap,
        adjustmentsSnap,
      ] = await Promise.all([
        wanted.has('settings') ? db.doc(`${base}/settings/config`).get() : Promise.resolve(null),
        wanted.has('categories') ? db.collection(`${base}/categories`).get() : Promise.resolve(null),
        wanted.has('products') ? db.collection(`${base}/products`).get() : Promise.resolve(null),
        wanted.has('batches') ? db.collection(`${base}/batches`).get() : Promise.resolve(null),
        wanted.has('sales') ? db.collection(`${base}/sales`).get() : Promise.resolve(null),
        wanted.has('expenses') ? db.collection(`${base}/expenses`).get() : Promise.resolve(null),
        wanted.has('adjustments')
          ? db.collection(`${base}/adjustments`).get()
          : Promise.resolve(null),
      ]);

      return {
        business,
        settings: settingsSnap?.exists ? (settingsSnap.data() as Partial<AppSettings>) : {},
        categories: categoriesSnap
          ? categoriesSnap.docs.map((d) => ({ ...(d.data() as Category), id: d.id }))
          : [],
        products: productsSnap
          ? productsSnap.docs.map((d) => ({ ...(d.data() as Product), id: d.id }))
          : [],
        batches: batchesSnap
          ? batchesSnap.docs.map((d) => ({ ...(d.data() as PurchaseBatch), id: d.id }))
          : [],
        sales: salesSnap
          ? salesSnap.docs.map((d) => ({ ...(d.data() as Sale), id: d.id }))
          : [],
        expenses: expensesSnap
          ? expensesSnap.docs.map((d) => ({ ...(d.data() as OperatingExpense), id: d.id }))
          : [],
        adjustments: adjustmentsSnap
          ? adjustmentsSnap.docs.map((d) => ({
              ...(d.data() as InventoryAdjustment),
              id: d.id,
            }))
          : [],
      };
    },
  };
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.header('authorization');
  if (authHeader) {
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match?.[1]?.trim()) return match[1].trim();
  }
  const alt = req.header('x-api-key');
  return alt?.trim() || null;
}

function parsePositiveInt(val: unknown): number | undefined {
  if (typeof val !== 'string' || !val.trim()) return undefined;
  const parsed = Number.parseInt(val, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function parseBool(val: unknown): boolean {
  return val === 'true' || val === '1';
}

function getBaseUrl(req: Request): string {
  const proto = req.header('x-forwarded-proto') || req.protocol || 'https';
  const host = req.header('x-forwarded-host') || req.header('host') || 'localhost';
  const prefix = req.baseUrl || '';
  return `${proto}://${host}${prefix}`;
}

/** Construye la app Express de solo lectura para Margen */
export function createMargenApiApp(storeOverride?: MargenDataStore) {
  const app = express();
  const getStore = () => storeOverride ?? createFirestoreDataStore();

  // Permite llamadas desde la PWA HTTPS en el navegador hacia 127.0.0.1 (Private Network Access)
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.header('access-control-request-private-network') === 'true') {
      res.setHeader('Access-Control-Allow-Private-Network', 'true');
    }
    next();
  });
  app.use(cors({ origin: true }));
  app.use(express.json());

  // Healthcheck público mínimo (sin datos de usuario)
  const healthHandler = (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'margen-agent-api',
      version: '1.0.0',
      database: FIRESTORE_DATABASE_ID,
      timestamp: new Date().toISOString(),
    });
  };
  app.get('/health', healthHandler);
  app.get('/v1/health', healthHandler);

  // Esquema OpenAPI 3.1 para conectar cualquier agente por URL
  app.get('/v1/openapi.json', (req: Request, res: Response) => {
    res.json(buildOpenApiSpec(getBaseUrl(req)));
  });

  // Middleware de autenticación por API key
  const requireApiKey = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        res.status(401).json({
          error: 'unauthorized',
          message: 'Falta token Bearer en Authorization o x-api-key.',
        });
        return;
      }

      const tokenHash = hashToken(token);
      const store = getStore();
      const indexDoc = await store.getApiKeyIndex(tokenHash);

      if (!indexDoc || !indexDoc.active) {
        res.status(401).json({
          error: 'invalid_token',
          message: 'API key inválida o desactivada.',
        });
        return;
      }

      const keyDoc = await store.getUserApiKey(indexDoc.uid, indexDoc.keyId);
      if (!keyDoc || !keyDoc.active) {
        res.status(401).json({
          error: 'revoked_token',
          message: 'La API key fue revocada o pausada por el dueño.',
        });
        return;
      }

      req.authContext = {
        uid: indexDoc.uid,
        keyId: indexDoc.keyId,
        keyScopeBusinessId: keyDoc.businessId || indexDoc.businessId || 'all',
      };

      // Actualiza último uso en segundo plano sin frenar la lectura
      void store
        .touchApiKeyLastUsed(indexDoc.uid, indexDoc.keyId, new Date().toISOString())
        .catch(() => {});

      next();
    } catch (err) {
      console.error('Auth error:', err);
      res.status(500).json({ error: 'auth_error', message: 'Error verificando API key.' });
    }
  };

  /** Resuelve la lista de negocios permitidos y el seleccionado para la consulta */
  async function resolveTargetBusinesses(req: AuthenticatedRequest) {
    const store = getStore();
    const { uid, keyScopeBusinessId } = req.authContext!;
    const [businesses, profile] = await Promise.all([
      store.listBusinesses(uid),
      store.getUserProfile(uid),
    ]);

    if (businesses.length === 0) {
      return { errorStatus: 404, error: 'El usuario aún no tiene negocios en Firestore.' };
    }

    const requestedId =
      typeof req.query.businessId === 'string' && req.query.businessId.trim()
        ? req.query.businessId.trim()
        : undefined;
    const allRequested = parseBool(req.query.allBusinesses);

    if (keyScopeBusinessId !== 'all') {
      if (allRequested || (requestedId && requestedId !== keyScopeBusinessId)) {
        return {
          errorStatus: 403,
          error: 'Esta API key solo tiene permiso sobre un negocio específico.',
        };
      }
      const match = businesses.find((b) => b.id === keyScopeBusinessId);
      if (!match) {
        return { errorStatus: 404, error: 'El negocio asignado a esta API key ya no existe.' };
      }
      return {
        businesses,
        activeBusinessId: profile?.activeBusinessId ?? match.id,
        targets: [match],
      };
    }

    if (allRequested) {
      return {
        businesses,
        activeBusinessId: profile?.activeBusinessId ?? businesses[0].id,
        targets: businesses,
      };
    }

    const chosenId = requestedId || profile?.activeBusinessId || businesses[0].id;
    const target = businesses.find((b) => b.id === chosenId) ?? businesses[0];
    if (requestedId && target.id !== requestedId) {
      return { errorStatus: 404, error: `No existe el negocio '${requestedId}'.` };
    }

    return {
      businesses,
      activeBusinessId: profile?.activeBusinessId ?? businesses[0].id,
      targets: [target],
    };
  }

  // Lee solo las colecciones necesarias cuando el store soporta lectura selectiva
  const loadCollections = (
    uid: string,
    business: Business,
    collections: BusinessCollectionKey[]
  ) => {
    const store = getStore();
    return store.getBusinessCollections
      ? store.getBusinessCollections(uid, business, collections)
      : store.getBusinessRawData(uid, business);
  };

  // Alcance de la llave + lista de negocios
  app.get('/v1/me', requireApiKey, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const store = getStore();
      const { uid, keyId, keyScopeBusinessId } = req.authContext!;
      const [businesses, profile] = await Promise.all([
        store.listBusinesses(uid),
        store.getUserProfile(uid),
      ]);

      const visibleBusinesses =
        keyScopeBusinessId === 'all'
          ? businesses
          : businesses.filter((b) => b.id === keyScopeBusinessId);

      res.json({
        uid,
        keyId,
        scopeBusinessId: keyScopeBusinessId,
        activeBusinessId: profile?.activeBusinessId ?? visibleBusinesses[0]?.id ?? null,
        businesses: visibleBusinesses,
      });
    } catch (err) {
      console.error('Error en /v1/me:', err);
      res.status(500).json({ error: 'internal_error' });
    }
  });

  // Snapshot completo (resumen + analítica + registros) o solo resumen
  const handleSnapshot =
    (includeRecordsDefault: boolean) =>
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const resolved = await resolveTargetBusinesses(req);
        if ('error' in resolved) {
          res.status(resolved.errorStatus!).json({ error: 'scope_error', message: resolved.error });
          return;
        }

        const store = getStore();
        const { uid } = req.authContext!;
        const from = typeof req.query.from === 'string' ? req.query.from.trim() : undefined;
        const to = typeof req.query.to === 'string' ? req.query.to.trim() : undefined;
        const limit = parsePositiveInt(req.query.limit);
        const tz = typeof req.query.tz === 'string' ? req.query.tz.trim() : undefined;
        const includeRecords =
          typeof req.query.includeRecords === 'string'
            ? parseBool(req.query.includeRecords)
            : includeRecordsDefault;

        const payloads = await Promise.all(
          resolved.targets.map(async (biz) => {
            const raw = await store.getBusinessRawData(uid, biz);
            return buildBusinessPayload(raw, { from, to, limit, includeRecords, timeZone: tz });
          })
        );

        const availableSummary = resolved.businesses.map((b) => ({
          id: b.id,
          nombre: b.nombre,
          esActivo: b.id === resolved.activeBusinessId,
        }));

        if (payloads.length === 1 && !parseBool(req.query.allBusinesses)) {
          res.json({
            ...payloads[0],
            negociosDisponibles:
              req.authContext!.keyScopeBusinessId === 'all' ? availableSummary : undefined,
          });
          return;
        }

        res.json({
          meta: {
            generadoEn: new Date().toISOString(),
            totalNegocios: payloads.length,
            activeBusinessId: resolved.activeBusinessId,
          },
          negocios: payloads,
        });
      } catch (err) {
        console.error('Error generando snapshot:', err);
        res.status(500).json({ error: 'internal_error', message: 'No se pudo leer Firestore.' });
      }
    };

  app.get('/v1/full', requireApiKey, handleSnapshot(true));
  app.get('/v1/summary', requireApiKey, handleSnapshot(false));

  // Productos enriquecidos con métricas de stock y FIFO
  app.get('/v1/products', requireApiKey, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const resolved = await resolveTargetBusinesses(req);
      if ('error' in resolved) {
        res.status(resolved.errorStatus!).json({ error: 'scope_error', message: resolved.error });
        return;
      }
      const raw = await loadCollections(req.authContext!.uid, resolved.targets[0], [
        'settings',
        'categories',
        'products',
        'batches',
        'sales',
      ]);
      const full = buildBusinessPayload(raw, {
        includeRecords: true,
        timeZone: typeof req.query.tz === 'string' ? req.query.tz : undefined,
      }) as {
        registros: {
          products: Array<
            ReturnType<typeof sanitizeProductForAgent> & {
              stockActual: number;
              archivado: boolean;
            }
          >;
        };
      };

      let items = full.registros.products;
      if (!parseBool(req.query.includeArchived)) {
        items = items.filter((p) => !p.archivado);
      }
      if (parseBool(req.query.onlyInStock)) {
        items = items.filter((p) => p.stockActual > 0);
      }

      res.json({ businessId: resolved.targets[0].id, count: items.length, products: items });
    } catch (err) {
      console.error('Error en /v1/products:', err);
      res.status(500).json({ error: 'internal_error' });
    }
  });

  // Helper compartido para colecciones con filtro de fechas y paginación por límite
  const registerDateListRoute = <T extends { fecha?: string }>(
    routePath: string,
    responseKey: string,
    requiredCollections: BusinessCollectionKey[],
    selectItems: (raw: BusinessRawData, req: Request) => T[]
  ) => {
    app.get(routePath, requireApiKey, async (req: AuthenticatedRequest, res: Response) => {
      try {
        const resolved = await resolveTargetBusinesses(req);
        if ('error' in resolved) {
          res.status(resolved.errorStatus!).json({ error: 'scope_error', message: resolved.error });
          return;
        }

        const raw = await loadCollections(
          req.authContext!.uid,
          resolved.targets[0],
          requiredCollections
        );
        const tz = resolveTimeZone(
          typeof req.query.tz === 'string' ? req.query.tz : raw.settings.timeZone
        );
        const sorted = [...selectItems(raw, req)].sort((a, b) =>
          (b.fecha || '').localeCompare(a.fecha || '')
        );
        let items = filterByDateRange(
          sorted,
          typeof req.query.from === 'string' ? req.query.from : undefined,
          typeof req.query.to === 'string' ? req.query.to : undefined,
          tz
        );
        const rawLimit = parsePositiveInt(req.query.limit);
        const limit = rawLimit ? Math.min(rawLimit, 2000) : undefined;
        if (limit) items = items.slice(0, limit);

        res.json({
          businessId: resolved.targets[0].id,
          count: items.length,
          [responseKey]: items,
        });
      } catch (err) {
        console.error(`Error en ${routePath}:`, err);
        res.status(500).json({ error: 'internal_error' });
      }
    });
  };

  registerDateListRoute('/v1/batches', 'batches', ['settings', 'batches'], (raw, req) =>
    parseBool(req.query.onlyAvailable)
      ? raw.batches.filter((b) => (b.cantidadDisponible || 0) > 0)
      : raw.batches
  );

  registerDateListRoute('/v1/sales', 'sales', ['settings', 'sales'], (raw, req) => {
    const estado = typeof req.query.estado === 'string' ? req.query.estado.trim() : '';
    return estado ? raw.sales.filter((s) => s.estado === estado) : raw.sales;
  });

  registerDateListRoute('/v1/expenses', 'expenses', ['settings', 'expenses'], (raw) => raw.expenses);
  registerDateListRoute(
    '/v1/adjustments',
    'adjustments',
    ['settings', 'adjustments'],
    (raw) => raw.adjustments
  );

  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      error: 'not_found',
      message: 'Ruta no encontrada. Consulta GET /v1/openapi.json para ver los endpoints.',
    });
  });

  return app;
}
