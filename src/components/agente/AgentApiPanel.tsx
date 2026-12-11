import React, { useEffect, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../lib/firebase';
import {
  DEFAULT_CLOUD_FUNCTION_URL,
  createAgentApiKey,
  deleteAgentApiKey,
  normalizeEndpointUrl,
  saveAgentApiConfig,
  subscribeAgentApiConfig,
  subscribeAgentApiKeys,
  toggleAgentApiKey,
} from '../../lib/agentApi';
import type { AgentApiKey } from '../../types';

export const AgentApiPanel: React.FC = () => {
  const { user } = useAuth();
  const {
    businesses,
    settings,
    categories,
    products,
    batches,
    sales,
    operatingExpenses,
    adjustments,
  } = useApp();

  const [endpointUrl, setEndpointUrl] = useState(DEFAULT_CLOUD_FUNCTION_URL);
  const [savedEndpointUrl, setSavedEndpointUrl] = useState('');
  const [savingUrl, setSavingUrl] = useState(false);
  const [urlMessage, setUrlMessage] = useState<string | null>(null);

  const [keys, setKeys] = useState<AgentApiKey[]>([]);
  const [keysLoading, setKeysLoading] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyBusinessId, setNewKeyBusinessId] = useState<string>('all');
  const [creatingKey, setCreatingKey] = useState(false);
  const [busyKeyId, setBusyKeyId] = useState<string | null>(null);
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  // Tokens recién generados en memoria (solo visibles en esta sesión; nunca se guardan en Firestore)
  const [sessionTokens, setSessionTokens] = useState<Record<string, string>>({});
  const [justCreatedKeyId, setJustCreatedKeyId] = useState<string | null>(null);
  const [copiedFlag, setCopiedFlag] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [testingConn, setTestingConn] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  // Escucha en tiempo real la configuración y llaves del usuario en Firestore
  useEffect(() => {
    if (!user) {
      setKeys([]);
      setSavedEndpointUrl('');
      setEndpointUrl(DEFAULT_CLOUD_FUNCTION_URL);
      return;
    }

    setKeysLoading(true);
    const unsubConfig = subscribeAgentApiConfig(
      db,
      user.uid,
      (cfg) => {
        const stored = cfg.endpointUrl?.trim() || '';
        setSavedEndpointUrl(stored);
        setEndpointUrl(stored || DEFAULT_CLOUD_FUNCTION_URL);
      },
      () => setErrorMsg('No se pudo leer la configuración de API en Firestore.')
    );

    const unsubKeys = subscribeAgentApiKeys(
      db,
      user.uid,
      (list) => {
        setKeys(list);
        setKeysLoading(false);
      },
      () => {
        setKeysLoading(false);
        setErrorMsg('No se pudieron cargar tus API keys.');
      }
    );

    return () => {
      unsubConfig();
      unsubKeys();
    };
  }, [user]);

  const activeEndpoint = normalizeEndpointUrl(endpointUrl || DEFAULT_CLOUD_FUNCTION_URL);
  const activeKeysCount = keys.filter((k) => k.active).length;
  const isHttpsToLocal =
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(activeEndpoint);

  const copyText = async (flag: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedFlag(flag);
      setTimeout(() => setCopiedFlag((prev) => (prev === flag ? null : prev)), 2000);
    } catch (err) {
      console.error('Error al copiar:', err);
    }
  };

  const handleSaveEndpoint = async () => {
    if (!user || savingUrl) return;
    setSavingUrl(true);
    setErrorMsg(null);
    setUrlMessage(null);
    try {
      const clean = normalizeEndpointUrl(endpointUrl);
      await saveAgentApiConfig(db, user.uid, { endpointUrl: clean });
      setUrlMessage('URL guardada en tu cuenta.');
      setTimeout(() => setUrlMessage(null), 2500);
    } catch (err) {
      console.error('Error guardando endpointUrl:', err);
      setErrorMsg('No se pudo guardar la URL del endpoint.');
    } finally {
      setSavingUrl(false);
    }
  };

  const handleCreateKey = async () => {
    if (!user || creatingKey) return;
    setCreatingKey(true);
    setErrorMsg(null);
    try {
      const { record, rawToken } = await createAgentApiKey(db, user.uid, {
        name: newKeyName.trim() || `Agente ${keys.length + 1}`,
        businessId: newKeyBusinessId,
      });
      setNewKeyName('');
      setSessionTokens((prev) => ({ ...prev, [record.id]: rawToken }));
      setJustCreatedKeyId(record.id);
      setRevealedKeys((prev) => ({ ...prev, [record.id]: true }));
    } catch (err) {
      console.error('Error creando API key:', err);
      setErrorMsg('No se pudo crear la API key. Verifica las reglas de Firestore.');
    } finally {
      setCreatingKey(false);
    }
  };

  const handleToggleKey = async (key: AgentApiKey) => {
    if (!user || busyKeyId) return;
    setBusyKeyId(key.id);
    setErrorMsg(null);
    try {
      await toggleAgentApiKey(db, user.uid, key, !key.active);
    } catch (err) {
      console.error('Error cambiando estado de key:', err);
      setErrorMsg('No se pudo actualizar el estado de la llave.');
    } finally {
      setBusyKeyId(null);
    }
  };

  const handleDeleteKey = async (key: AgentApiKey) => {
    if (!user || busyKeyId) return;
    setBusyKeyId(key.id);
    setErrorMsg(null);
    try {
      await deleteAgentApiKey(db, user.uid, key);
      setSessionTokens((prev) => {
        if (!(key.id in prev)) return prev;
        const next = { ...prev };
        delete next[key.id];
        return next;
      });
      if (justCreatedKeyId === key.id) setJustCreatedKeyId(null);
    } catch (err) {
      console.error('Error eliminando key:', err);
      setErrorMsg('No se pudo revocar la llave.');
    } finally {
      setBusyKeyId(null);
    }
  };

  const handleTestConnection = async () => {
    if (!activeEndpoint || testingConn) return;
    setTestingConn(true);
    setTestResult(null);
    try {
      const healthRes = await fetch(`${activeEndpoint}/v1/health`);
      if (!healthRes.ok) {
        setTestResult({
          ok: false,
          text: `El servidor respondió HTTP ${healthRes.status} en /v1/health.`,
        });
        return;
      }

      const activeKey = keys.find((k) => k.active && (sessionTokens[k.id] || k.token));
      const tokenForTest = activeKey ? sessionTokens[activeKey.id] || activeKey.token : undefined;
      if (!activeKey || !tokenForTest) {
        const hasKeys = keys.some((k) => k.active);
        setTestResult({
          ok: true,
          text: hasKeys
            ? 'Backend en línea (/v1/health OK). Tus llaves están protegidas por hash; genera una nueva si quieres probar /v1/me desde aquí.'
            : 'Backend en línea (/v1/health OK). Crea una API key para probar lectura autenticada.',
        });
        return;
      }

      const meRes = await fetch(`${activeEndpoint}/v1/me`, {
        headers: { Authorization: `Bearer ${tokenForTest}` },
      });
      if (!meRes.ok) {
        setTestResult({
          ok: false,
          text: `Backend en línea, pero /v1/me devolvió HTTP ${meRes.status}.`,
        });
        return;
      }
      const meData = (await meRes.json()) as { businesses?: unknown[] };
      const count = Array.isArray(meData.businesses) ? meData.businesses.length : 0;
      setTestResult({
        ok: true,
        text: `Conexión verificada con "${activeKey.name}" (${count} negocio${count === 1 ? '' : 's'} accesible${count === 1 ? '' : 's'}).`,
      });
    } catch {
      setTestResult({
        ok: false,
        text: 'No se pudo conectar a esa URL. Despliega Cloud Functions o levanta el servidor local (npm run api:serve).',
      });
    } finally {
      setTestingConn(false);
    }
  };

  const handleDownloadSnapshot = () => {
    const payload = {
      generadoEn: new Date().toISOString(),
      negocio: settings.businessName || 'Margen',
      settings,
      categories,
      products: products.map((p) => ({
        ...p,
        imagen: p.imagen?.startsWith('data:') ? '[data-uri-omitida]' : p.imagen,
      })),
      batches,
      sales,
      operatingExpenses,
      adjustments,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `margen-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getBusinessLabel = (businessId: string) => {
    if (businessId === 'all') return 'Todos los negocios';
    return businesses.find((b) => b.id === businessId)?.nombre || businessId;
  };

  const inputCls =
    'w-full h-9 bg-surface-container-highest border border-outline-variant text-on-surface rounded-lg px-3 font-bold text-[11px] focus:outline-none focus:border-primary disabled:opacity-50 disabled:pointer-events-none';

  return (
    <div
      id="agent-api-panel"
      className="p-3 bg-surface-container border border-outline/30 rounded-xl space-y-3"
    >
      {/* Cabecera */}
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-on-surface-variant uppercase tracking-wider text-[10px] flex items-center gap-1.5">
          <Bot className="w-3.5 h-3.5 text-primary" />
          API para Agente IA (solo lectura)
        </span>
        {!user ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
            Local
          </span>
        ) : activeKeysCount > 0 ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20">
            <KeyRound className="w-3 h-3" /> {activeKeysCount}{' '}
            {activeKeysCount === 1 ? 'llave activa' : 'llaves activas'}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-surface-container-highest text-on-surface-variant border border-outline-variant">
            Sin llaves
          </span>
        )}
      </div>

      <p className="text-[10px] text-on-surface-variant leading-relaxed">
        Conecta tu agente externo (OpenCode, Hermes, ChatGPT, n8n, scripts) para leer
        KPIs, lotes FIFO, ventas, gastos y alertas de Firestore en tiempo real.
      </p>

      {!user && (
        <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[11px] text-amber-400 font-bold">
          Inicia sesión para generar y guardar API keys sincronizadas en tu cuenta de
          Firestore.
        </div>
      )}

      {/* URL del Backend */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="font-bold text-on-surface-variant uppercase tracking-wider text-[9px]">
            URL base de la API
          </label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!user}
              onClick={() => setEndpointUrl(DEFAULT_CLOUD_FUNCTION_URL)}
              className="text-[9px] font-bold text-primary hover:underline disabled:opacity-40"
            >
              Cloud Function
            </button>
            <span className="text-outline">·</span>
            <button
              type="button"
              disabled={!user}
              onClick={() => setEndpointUrl('http://127.0.0.1:8787')}
              className="text-[9px] font-bold text-on-surface-variant hover:text-on-surface disabled:opacity-40"
            >
              Local :8787
            </button>
          </div>
        </div>

        <input
          type="url"
          value={endpointUrl}
          disabled={!user}
          placeholder={DEFAULT_CLOUD_FUNCTION_URL}
          onChange={(e) => setEndpointUrl(e.target.value)}
          className={`${inputCls} font-mono`}
        />

        <div className="flex gap-1.5">
          <button
            type="button"
            disabled={!user || savingUrl || normalizeEndpointUrl(endpointUrl) === savedEndpointUrl}
            onClick={handleSaveEndpoint}
            className="flex-1 py-1.5 bg-primary text-on-primary rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 hover:opacity-95 disabled:opacity-50 disabled:pointer-events-none"
          >
            {savingUrl ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
            Guardar URL
          </button>
          <button
            type="button"
            disabled={!activeEndpoint || testingConn}
            onClick={handleTestConnection}
            className="px-3 py-1.5 bg-surface-container-highest border border-outline-variant text-on-surface rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 hover:border-primary disabled:opacity-50"
          >
            {testingConn ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <RefreshCw className="w-3 h-3" />
            )}
            Probar
          </button>
          <button
            type="button"
            onClick={() => copyText('openapi', `${activeEndpoint}/v1/openapi.json`)}
            className="px-2.5 py-1.5 bg-surface-container-highest border border-outline-variant text-on-surface rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 hover:border-primary"
            title="Copiar URL del esquema OpenAPI"
          >
            {copiedFlag === 'openapi' ? (
              <Check className="w-3 h-3 text-emerald-400" />
            ) : (
              <Copy className="w-3 h-3" />
            )}
            OpenAPI
          </button>
        </div>

        {urlMessage && (
          <p className="text-[10px] text-emerald-400 font-bold">{urlMessage}</p>
        )}
        {isHttpsToLocal && (
          <p className="text-[10px] text-amber-400/90 leading-snug">
            Nota: desde HTTPS hacia <code>127.0.0.1</code>, Chromium pide permiso de red local y Safari/iOS suele bloquearlo.
          </p>
        )}
        {testResult && (
          <p
            className={`text-[10px] font-bold p-2 rounded-lg border ${
              testResult.ok
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
            }`}
          >
            {testResult.text}
          </p>
        )}
      </div>

      {/* Generador de llaves */}
      {user && (
        <div className="pt-2 border-t border-outline-variant/40 space-y-2">
          <span className="block font-bold text-on-surface-variant uppercase tracking-wider text-[9px]">
            Generar nueva API Key
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={newKeyName}
              maxLength={40}
              placeholder="Nombre (ej. Hermes, ChatGPT)"
              onChange={(e) => setNewKeyName(e.target.value)}
              className={inputCls}
            />
            <select
              value={newKeyBusinessId}
              onChange={(e) => setNewKeyBusinessId(e.target.value)}
              className={inputCls}
            >
              <option value="all">Todos los negocios</option>
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  Solo: {b.nombre}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            disabled={creatingKey}
            onClick={handleCreateKey}
            className="w-full py-2 bg-primary/15 hover:bg-primary/25 text-primary border border-primary/30 font-bold rounded-xl text-[11px] flex items-center justify-center gap-1.5 transition-all disabled:opacity-50"
          >
            {creatingKey ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            Generar API Key de lectura
          </button>

          {justCreatedKeyId && sessionTokens[justCreatedKeyId] && (
            <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-emerald-400">
                  Copia tu token ahora — no volverá a mostrarse al cerrar esta vista
                </span>
                <button
                  type="button"
                  onClick={() => setJustCreatedKeyId(null)}
                  className="text-[9px] font-bold text-on-surface-variant hover:text-on-surface"
                >
                  Listo
                </button>
              </div>
              <code className="block text-[10px] font-mono text-on-surface bg-surface-container rounded px-2 py-1 break-all">
                {sessionTokens[justCreatedKeyId]}
              </code>
            </div>
          )}
        </div>
      )}

      {/* Listado de llaves guardadas */}
      {user && (
        <div className="space-y-2">
          {keysLoading ? (
            <div className="flex items-center justify-center py-3 text-[10px] text-on-surface-variant gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
              Cargando llaves...
            </div>
          ) : keys.length > 0 ? (
            <div className="space-y-2">
              {keys.map((k) => {
                const rawSecret = sessionTokens[k.id] || k.token;
                const isLegacyPlaintext = !sessionTokens[k.id] && Boolean(k.token);
                const isRevealed = Boolean(revealedKeys[k.id]) && Boolean(rawSecret);
                const curlCmd = `curl -sS "${activeEndpoint}/v1/full" -H "Authorization: Bearer ${rawSecret || '<TU_TOKEN>'}"`;
                const busy = busyKeyId === k.id;
                return (
                  <div
                    key={k.id}
                    className={`p-2.5 rounded-xl border space-y-2 ${
                      k.active
                        ? 'bg-surface-container-highest/60 border-outline-variant'
                        : 'bg-surface-container-highest/25 border-outline-variant/40 opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-on-surface truncate">
                          {k.name}
                          {isLegacyPlaintext && (
                            <span className="ml-1.5 text-[9px] font-bold text-amber-400">
                              (Legacy · conviene rotar)
                            </span>
                          )}
                        </p>
                        <p className="text-[9px] text-on-surface-variant truncate">
                          Alcance: {getBusinessLabel(k.businessId)}
                          {k.lastUsedAt
                            ? ` · Último uso: ${new Date(k.lastUsedAt).toLocaleDateString('es-MX')}`
                            : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleKey(k)}
                          className={`px-2 py-0.5 rounded-full text-[9px] font-bold border transition-colors ${
                            k.active
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              : 'bg-surface-container text-on-surface-variant border-outline-variant'
                          }`}
                        >
                          {k.active ? 'Activa' : 'Pausada'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteKey(k)}
                          title="Revocar llave"
                          className="p-1 rounded-lg text-on-surface-variant hover:text-error hover:bg-error/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 bg-surface-container border border-outline-variant/60 rounded-lg px-2 py-1.5">
                      <code className="flex-1 text-[10px] font-mono text-on-surface truncate">
                        {isRevealed ? rawSecret : k.prefix}
                      </code>
                      {rawSecret ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedKeys((prev) => ({ ...prev, [k.id]: !isRevealed }))
                            }
                            className="p-1 text-on-surface-variant hover:text-on-surface"
                            title={isRevealed ? 'Ocultar token' : 'Mostrar token'}
                          >
                            {isRevealed ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => copyText(`tok-${k.id}`, rawSecret)}
                            className="px-2 py-0.5 bg-surface-container-highest border border-outline-variant rounded text-[9px] font-bold text-on-surface hover:border-primary flex items-center gap-1"
                          >
                            {copiedFlag === `tok-${k.id}` ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            Token
                          </button>
                        </>
                      ) : (
                        <span className="text-[9px] font-bold text-on-surface-variant px-1.5">
                          Solo hash SHA-256
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => copyText(`curl-${k.id}`, curlCmd)}
                        className="px-2 py-0.5 bg-primary/15 border border-primary/30 rounded text-[9px] font-bold text-primary hover:bg-primary/25 flex items-center gap-1"
                      >
                        {copiedFlag === `curl-${k.id}` ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        cURL
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      )}

      {errorMsg && <p className="text-[10px] text-error font-bold">{errorMsg}</p>}

      {/* Endpoints + Respaldo JSON inmediato */}
      <div className="pt-2 border-t border-outline-variant/40 space-y-2">
        <div className="flex flex-wrap gap-1 text-[9px] font-mono text-on-surface-variant">
          {['/v1/full', '/v1/summary', '/v1/products', '/v1/batches', '/v1/sales', '/v1/expenses'].map(
            (ep) => (
              <span
                key={ep}
                className="px-1.5 py-0.5 rounded bg-surface-container-highest border border-outline-variant/50"
              >
                GET {ep}
              </span>
            )
          )}
        </div>
        <button
          type="button"
          onClick={handleDownloadSnapshot}
          className="w-full py-2 bg-surface-container-highest hover:border-primary text-on-surface border border-outline-variant rounded-xl text-[10px] font-bold flex items-center justify-center gap-1.5 transition-colors"
        >
          <Download className="w-3.5 h-3.5 text-primary" />
          Descargar Snapshot JSON actual (respaldo offline)
        </button>
      </div>
    </div>
  );
};
