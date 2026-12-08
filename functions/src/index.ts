import { onRequest } from 'firebase-functions/v2/https';
import { createMargenApiApp } from './app';

/** Cloud Function HTTPS v2: API de solo lectura para agentes IA */
export const api = onRequest(
  {
    region: 'us-central1',
    cors: true,
    timeoutSeconds: 60,
    memory: '256MiB',
  },
  createMargenApiApp()
);
