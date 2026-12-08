/**
 * Genera el esquema OpenAPI 3.1 para conectar Margen directo a agentes IA
 * (ChatGPT Actions, LangChain, OpenCode, Hermes, n8n, etc.)
 */
export function buildOpenApiSpec(baseUrl: string) {
  return {
    openapi: '3.1.0',
    info: {
      title: 'Margen Agent Read API',
      version: '1.0.0',
      description:
        'API de solo lectura para consultar inventario FIFO, lotes, ventas, gastos, márgenes y alertas de negocio en Margen.',
    },
    servers: [{ url: baseUrl }],
    security: [{ BearerAuth: [] }],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          description: 'Token mg_live_... generado en Configuración -> API para Agente IA',
        },
      },
    },
    paths: {
      '/v1/me': {
        get: {
          operationId: 'getScope',
          summary: 'Lista el alcance de la API key y los negocios disponibles',
          responses: {
            '200': { description: 'Información del usuario, negocios y negocio activo' },
          },
        },
      },
      '/v1/full': {
        get: {
          operationId: 'getFullSnapshot',
          summary:
            'Obtiene toda la data de Margen: KPIs, inventario FIFO, alertas, series, top productos y registros',
          parameters: [
            { name: 'businessId', in: 'query', schema: { type: 'string' }, description: 'ID del negocio (opcional si la llave es de todos)' },
            { name: 'allBusinesses', in: 'query', schema: { type: 'boolean' }, description: 'true para incluir todos los negocios cuando la llave tiene alcance global' },
            { name: 'from', in: 'query', schema: { type: 'string' }, description: 'Fecha inicio YYYY-MM-DD para filtrar registros' },
            { name: 'to', in: 'query', schema: { type: 'string' }, description: 'Fecha fin YYYY-MM-DD para filtrar registros' },
            { name: 'limit', in: 'query', schema: { type: 'integer' }, description: 'Límite máximo por colección de registros (máx 2000)' },
            { name: 'tz', in: 'query', schema: { type: 'string' }, description: 'Zona horaria IANA (ej. America/Mexico_City)' },
          ],
          responses: {
            '200': { description: 'Snapshot analítico completo y registros del negocio' },
          },
        },
      },
      '/v1/summary': {
        get: {
          operationId: 'getExecutiveSummary',
          summary: 'Obtiene métricas ejecutivas, inventario, alertas y top productos sin registros crudos',
          parameters: [
            { name: 'businessId', in: 'query', schema: { type: 'string' } },
            { name: 'allBusinesses', in: 'query', schema: { type: 'boolean' } },
            { name: 'tz', in: 'query', schema: { type: 'string' } },
          ],
          responses: {
            '200': { description: 'Resumen ejecutivo del negocio' },
          },
        },
      },
      '/v1/products': {
        get: {
          operationId: 'listProducts',
          summary: 'Lista el catálogo de productos enriquecido con stock, costo FIFO, rotación y márgenes',
          parameters: [
            { name: 'businessId', in: 'query', schema: { type: 'string' } },
            { name: 'onlyInStock', in: 'query', schema: { type: 'boolean' } },
            { name: 'includeArchived', in: 'query', schema: { type: 'boolean' } },
          ],
          responses: { '200': { description: 'Listado de productos' } },
        },
      },
      '/v1/batches': {
        get: {
          operationId: 'listBatches',
          summary: 'Lista lotes de compra FIFO con costo real unitario y disponibilidad',
          parameters: [
            { name: 'businessId', in: 'query', schema: { type: 'string' } },
            { name: 'onlyAvailable', in: 'query', schema: { type: 'boolean' } },
            { name: 'from', in: 'query', schema: { type: 'string' } },
            { name: 'to', in: 'query', schema: { type: 'string' } },
            { name: 'limit', in: 'query', schema: { type: 'integer' } },
          ],
          responses: { '200': { description: 'Listado de lotes' } },
        },
      },
      '/v1/sales': {
        get: {
          operationId: 'listSales',
          summary: 'Lista ventas registradas con asignaciones FIFO, gastos de venta y margen real',
          parameters: [
            { name: 'businessId', in: 'query', schema: { type: 'string' } },
            { name: 'estado', in: 'query', schema: { type: 'string', enum: ['confirmada', 'cancelada'] } },
            { name: 'from', in: 'query', schema: { type: 'string' } },
            { name: 'to', in: 'query', schema: { type: 'string' } },
            { name: 'limit', in: 'query', schema: { type: 'integer' } },
          ],
          responses: { '200': { description: 'Listado de ventas' } },
        },
      },
      '/v1/expenses': {
        get: {
          operationId: 'listExpenses',
          summary: 'Lista gastos operativos registrados',
          parameters: [
            { name: 'businessId', in: 'query', schema: { type: 'string' } },
            { name: 'from', in: 'query', schema: { type: 'string' } },
            { name: 'to', in: 'query', schema: { type: 'string' } },
            { name: 'limit', in: 'query', schema: { type: 'integer' } },
          ],
          responses: { '200': { description: 'Listado de gastos operativos' } },
        },
      },
      '/v1/adjustments': {
        get: {
          operationId: 'listAdjustments',
          summary: 'Lista ajustes y mermas de inventario',
          parameters: [
            { name: 'businessId', in: 'query', schema: { type: 'string' } },
            { name: 'from', in: 'query', schema: { type: 'string' } },
            { name: 'to', in: 'query', schema: { type: 'string' } },
            { name: 'limit', in: 'query', schema: { type: 'integer' } },
          ],
          responses: { '200': { description: 'Listado de ajustes de inventario' } },
        },
      },
    },
  };
}
