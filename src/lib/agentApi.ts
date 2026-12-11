import {
  Firestore,
  collection,
  doc,
  onSnapshot,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import type { AgentApiConfig, AgentApiKey } from '../types';

/** URL sugerida por defecto para Firebase Cloud Functions v2 del proyecto */
export const DEFAULT_CLOUD_FUNCTION_URL =
  'https://us-central1-gen-lang-client-0483115644.cloudfunctions.net/api';

/** Convierte bytes aleatorios a string hexadecimal */
function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Genera un token de solo lectura con 192 bits de entropía */
export function generateApiToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return `mg_live_${bytesToHex(bytes)}`;
}

/** Hash SHA-256 en hexadecimal (64 caracteres) compatible con apiKeyIndex */
export async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return bytesToHex(new Uint8Array(digest));
}

/** Prefijo corto legible para identificar la llave en pantalla */
export function buildTokenPrefix(token: string): string {
  if (token.length <= 16) return token;
  return `${token.slice(0, 12)}…${token.slice(-4)}`;
}

/** Normaliza la URL base del endpoint quitando barras finales */
export function normalizeEndpointUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

/** Escucha en vivo la configuración compartida de la API del agente */
export function subscribeAgentApiConfig(
  db: Firestore,
  uid: string,
  onData: (config: AgentApiConfig) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    doc(db, 'users', uid, 'integrations', 'agentApi'),
    (snap) => {
      onData(snap.exists() ? (snap.data() as AgentApiConfig) : {});
    },
    (err) => {
      console.error('Error leyendo config de API para agente:', err);
      onError?.(err);
    }
  );
}

/** Guarda la URL del endpoint en Firestore (sincronizada en todos los dispositivos) */
export async function saveAgentApiConfig(
  db: Firestore,
  uid: string,
  config: AgentApiConfig
): Promise<void> {
  const cleanUrl = config.endpointUrl ? normalizeEndpointUrl(config.endpointUrl) : '';
  await setDoc(
    doc(db, 'users', uid, 'integrations', 'agentApi'),
    {
      endpointUrl: cleanUrl,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

/** Escucha en vivo las API keys del usuario ordenadas de la más reciente a la más antigua */
export function subscribeAgentApiKeys(
  db: Firestore,
  uid: string,
  onData: (keys: AgentApiKey[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    collection(db, 'users', uid, 'apiKeys'),
    (snap) => {
      const list = snap.docs
        .map((d) => ({ ...(d.data() as AgentApiKey), id: d.id }))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onData(list);
    },
    (err) => {
      console.error('Error leyendo API keys:', err);
      onError?.(err);
    }
  );
}

/** Crea una nueva API key sin guardar el secreto en claro; solo persiste prefijo y hash SHA-256 */
export async function createAgentApiKey(
  db: Firestore,
  uid: string,
  params: { name: string; businessId: string }
): Promise<{ record: AgentApiKey; rawToken: string }> {
  const id = `key_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const rawToken = generateApiToken();
  const tokenHash = await sha256Hex(rawToken);
  const createdAt = new Date().toISOString();

  const record: AgentApiKey = {
    id,
    name: params.name.trim() || 'Agente IA',
    prefix: buildTokenPrefix(rawToken),
    tokenHash,
    businessId: params.businessId || 'all',
    active: true,
    createdAt,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid, 'apiKeys', id), record);
  batch.set(doc(db, 'apiKeyIndex', tokenHash), {
    uid,
    keyId: id,
    businessId: record.businessId,
    active: true,
    createdAt,
  });
  await batch.commit();

  return { record, rawToken };
}

/** Activa o pausa una API key tanto en el perfil del dueño como en el índice */
export async function toggleAgentApiKey(
  db: Firestore,
  uid: string,
  key: AgentApiKey,
  active: boolean
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid, 'apiKeys', key.id), { active }, { merge: true });
  if (key.tokenHash) {
    batch.set(
      doc(db, 'apiKeyIndex', key.tokenHash),
      {
        uid,
        keyId: key.id,
        businessId: key.businessId || 'all',
        active,
        createdAt: key.createdAt,
      },
      { merge: true }
    );
  }
  await batch.commit();
}

/** Revoca y elimina una API key de Firestore */
export async function deleteAgentApiKey(
  db: Firestore,
  uid: string,
  key: AgentApiKey
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', uid, 'apiKeys', key.id));
  if (key.tokenHash) {
    batch.delete(doc(db, 'apiKeyIndex', key.tokenHash));
  }
  await batch.commit();
}
