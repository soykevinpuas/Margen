import fs from 'node:fs';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { createMargenApiApp } from './app';

/**
 * Arranque standalone en Node/Express para correr el mismo backend localmente
 * o en cualquier hosting (VPS, Railway, Render, Cloud Run) sin depender de Blaze.
 */
function initAdminFromEnv() {
  if (getApps().length > 0) return;

  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const keyPath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH || process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (rawJson) {
    initializeApp({ credential: cert(JSON.parse(rawJson)) });
    return;
  }

  if (keyPath && fs.existsSync(keyPath)) {
    const parsed = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
    initializeApp({ credential: cert(parsed) });
    return;
  }

  initializeApp();
}

initAdminFromEnv();

const port = Number.parseInt(process.env.PORT || '8787', 10);
const host = process.env.HOST || '127.0.0.1';
const app = createMargenApiApp();

app.listen(port, host, () => {
  console.log(`Margen Agent Read API escuchando en http://${host}:${port}`);
  console.log(`OpenAPI: http://${host}:${port}/v1/openapi.json`);
});
