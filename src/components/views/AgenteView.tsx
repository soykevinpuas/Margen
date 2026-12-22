import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  GEMINI_MODELS,
  getGeminiApiKey,
  getGeminiModel,
  runMargenAgent,
  setGeminiApiKey,
  setGeminiModel,
  type ActionProposalBlock,
  type ChatTurnMessage,
  type GeminiModelId,
} from '../../lib/agentEngine';
import { AgentDataCards } from '../agente/AgentDataCards';

const QUICK_PROMPTS = [
  { label: '¿Qué canal vende más?', prompt: '¿Qué canal de venta me deja más ganancia e ingresos?' },
  { label: 'Resumen de este mes', prompt: 'Dame el resumen financiero exacto de este mes.' },
  { label: '¿Qué debo resurtir?', prompt: 'Revisa la salud de mi inventario y dime qué productos están agotados o con stock bajo.' },
  { label: 'Top productos', prompt: '¿Cuáles son mis productos más rentables?' },
  { label: 'Tendencia mensual', prompt: 'Muéstrame el desglose financiero mes a mes.' },
];

/** Renderiza negritas (**texto**) y viñetas simples en React sin dangerouslySetInnerHTML */
function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  const renderInline = (line: string) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={idx} className="font-bold text-on-surface">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-1.5 text-xs leading-relaxed text-on-surface/95">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1" />;
        if (line.startsWith('- ') || line.startsWith('• ') || line.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-primary font-bold mt-0.5">•</span>
              <span className="flex-1">{renderInline(line.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

const CHAT_STORAGE_PREFIX = 'margen_agent_chat_v1_';
const MAX_PERSISTED_MESSAGES = 40;

function readPersistedChat(businessId: string): ChatTurnMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${CHAT_STORAGE_PREFIX}${businessId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChatTurnMessage[]) : [];
  } catch {
    return [];
  }
}

function writePersistedChat(businessId: string, messages: ChatTurnMessage[]): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = messages.slice(-MAX_PERSISTED_MESSAGES);
    if (trimmed.length === 0) {
      localStorage.removeItem(`${CHAT_STORAGE_PREFIX}${businessId}`);
    } else {
      localStorage.setItem(`${CHAT_STORAGE_PREFIX}${businessId}`, JSON.stringify(trimmed));
    }
  } catch {
    // Ignora errores de cuota en localStorage
  }
}

export const AgenteView: React.FC = () => {
  const {
    currentBusinessId,
    settings,
    products,
    batches,
    sales,
    operatingExpenses,
    addSale,
    addOperatingExpense,
    updateSettings,
  } = useApp();

  const chatBizKey = currentBusinessId || 'default';
  const [apiKey, setApiKey] = useState<string>(() => getGeminiApiKey());
  const [keyDraft, setKeyDraft] = useState<string>(() => getGeminiApiKey());
  const [showKey, setShowKey] = useState<boolean>(false);
  const [model, setModel] = useState<GeminiModelId>(() => getGeminiModel());
  const [showSettingsPanel, setShowSettingsPanel] = useState<boolean>(false);

  const [messages, setMessages] = useState<ChatTurnMessage[]>(() =>
    readPersistedChat(chatBizKey)
  );
  const [input, setInput] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const loadedBizRef = useRef<string>(chatBizKey);

  // Al cambiar de negocio, carga su historial propio sin pisarlo con el anterior
  useEffect(() => {
    if (loadedBizRef.current !== chatBizKey) {
      loadedBizRef.current = chatBizKey;
      setMessages(readPersistedChat(chatBizKey));
    }
  }, [chatBizKey]);

  // Persiste el chat en localStorage para sobrevivir cambios de pestaña y recargas
  useEffect(() => {
    if (loadedBizRef.current !== chatBizKey) return;
    writePersistedChat(chatBizKey, messages);
  }, [chatBizKey, messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = keyDraft.trim();
    if (!cleaned) return;
    setGeminiApiKey(cleaned);
    setApiKey(cleaned);
    setShowSettingsPanel(false);
  };

  const handleRemoveKey = () => {
    setGeminiApiKey('');
    setApiKey('');
    setKeyDraft('');
    setShowSettingsPanel(false);
  };

  const handleChangeModel = (nextModel: GeminiModelId) => {
    setGeminiModel(nextModel);
    setModel(nextModel);
  };

  const handleSend = async (customText?: string) => {
    const text = (customText ?? input).trim();
    if (!text || isLoading || !apiKey) return;

    const userMsg: ChatTurnMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      createdAt: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setIsLoading(true);

    try {
      const result = await runMargenAgent({
        apiKey,
        model,
        history: messages,
        userMessage: text,
        ctx: {
          settings,
          products,
          batches,
          sales,
          operatingExpenses,
        },
      });

      const assistantMsg: ChatTurnMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: result.text,
        blocks: result.blocks,
        toolsUsed: result.toolsUsed,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : String(err);
      let detail = raw;
      try {
        const parsed = JSON.parse(raw);
        if (parsed?.error?.message) detail = parsed.error.message;
      } catch {
        // raw no es JSON puro
      }

      let friendly = 'No pude conectar con Gemini. Intenta de nuevo en unos segundos.';
      if (/API_KEY_INVALID|API key not valid|401|403/i.test(raw)) {
        friendly =
          'Tu API key de Gemini parece inválida o sin permisos. Revísala en el botón de Ajustes arriba.';
      } else if (/429|RESOURCE_EXHAUSTED|quota|rate/i.test(raw)) {
        friendly =
          'Se alcanzó el límite temporal del Free Tier de Gemini. Espera unos segundos e intenta de nuevo.';
      } else if (/404|NOT_FOUND|not found/i.test(raw)) {
        friendly =
          'El modelo seleccionado no está disponible para tu key. Prueba cambiar el modelo en el botón de Ajustes arriba.';
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: `${friendly}\n\nDetalle técnico: ${detail.slice(0, 220)}`,
          error: true,
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const updateProposalInMessages = (
    proposalId: string,
    status: 'confirmed' | 'cancelled',
    resultMessage?: string
  ) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (!m.blocks) return m;
        return {
          ...m,
          blocks: m.blocks.map((b) =>
            b.type === 'action_proposal' && b.proposalId === proposalId
              ? { ...b, status, resultMessage }
              : b
          ),
        };
      })
    );
  };

  const handleConfirmProposal = (proposal: ActionProposalBlock) => {
    if (proposal.status !== 'pending') return;
    const p = proposal.payload;

    if (p.kind === 'sale') {
      const res = addSale({
        productoId: p.productoId,
        cantidad: p.cantidad,
        precioVentaUnitarioMXN: p.precioVentaUnitarioMXN,
        gastosDeVenta: [],
        metodoAsignacion: 'FIFO',
        fecha: new Date().toISOString(),
        canalVenta: p.canalVenta,
        ubicacion: p.ubicacion,
        notas: p.notas,
      });

      if (res.success && res.sale) {
        // Si usó un canal nuevo, lo guarda en la lista de canales del negocio
        if (p.canalVenta) {
          const existing = settings.salesChannels ?? [];
          const hasCanal = existing.some(
            (c) => c.toLowerCase() === p.canalVenta!.toLowerCase()
          );
          if (!hasCanal) {
            updateSettings({ salesChannels: [...existing, p.canalVenta] });
          }
        }
        updateProposalInMessages(
          proposal.proposalId,
          'confirmed',
          `Venta ${res.sale.id} registrada correctamente.`
        );
      } else {
        updateProposalInMessages(
          proposal.proposalId,
          'cancelled',
          res.message || 'No se pudo registrar la venta.'
        );
      }
      return;
    }

    const exp = addOperatingExpense({
      concepto: p.concepto,
      categoria: p.categoria,
      montoMXN: p.montoMXN,
      fecha: p.fecha,
      esRecurrente: p.esRecurrente,
      notas: p.notas,
    });
    updateProposalInMessages(
      proposal.proposalId,
      'confirmed',
      `Gasto ${exp.id} guardado correctamente.`
    );
  };

  const handleCancelProposal = (proposalId: string) => {
    updateProposalInMessages(proposalId, 'cancelled', 'Acción cancelada.');
  };

  // Pantalla inicial si aún no se ha pegado la API key de Gemini
  if (!apiKey) {
    return (
      <div className="px-4 py-6 max-w-lg mx-auto space-y-5">
        <div className="bg-surface-container border border-outline-variant rounded-2xl p-5 space-y-4 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary shrink-0">
              <span className="material-symbols-outlined text-2xl">auto_awesome</span>
            </div>
            <div>
              <h2 className="text-base font-headline font-bold text-on-surface">
                Activa tu Agente de Margen
              </h2>
              <p className="text-xs text-on-surface-variant">
                Data 100% verídica de tu negocio con Gemini Free Tier ($0)
              </p>
            </div>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-xl p-3.5 space-y-2 text-xs text-on-surface-variant">
            <p className="font-bold text-on-surface">¿Cómo conectarlo en 1 paso?</p>
            <p>
              Pega abajo la API key que copiaste de{' '}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="text-primary font-bold underline"
              >
                aistudio.google.com/apikey
              </a>
              .
            </p>
            <p className="text-[11px]">
              Se guarda <strong>solo en este dispositivo</strong> (localStorage), nunca se sube a
              Firestore ni a GitHub.
            </p>
          </div>

          <form onSubmit={handleSaveKey} className="space-y-3">
            <div className="space-y-1">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                Gemini API Key
              </label>
              <div className="relative flex items-center">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={keyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                  placeholder="AIzaSy..."
                  autoComplete="off"
                  className="w-full h-11 bg-surface-container-highest border border-outline-variant text-on-surface rounded-xl pl-3.5 pr-10 text-xs font-mono focus:outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  className="absolute right-2.5 text-on-surface-variant hover:text-on-surface"
                  title={showKey ? 'Ocultar' : 'Mostrar'}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {showKey ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={!keyDraft.trim()}
              className="w-full py-3 bg-primary text-on-primary font-bold text-xs rounded-xl shadow-md hover:opacity-95 active:scale-95 transition-all disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[18px]">key</span>
              Guardar Key y Abrir Chat
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-132px)] lg:h-[calc(100vh-88px)] px-3 sm:px-4 pt-3 pb-2">
      {/* Barra superior del chat */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-outline-variant/40 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary shrink-0">
            <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-headline font-bold text-on-surface truncate">
              Copiloto · {settings.businessName}
            </h2>
            <p className="text-[10px] text-on-surface-variant truncate">
              Conectado a {sales.length} ventas · {products.filter((p) => !p.archivado).length}{' '}
              productos
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              title="Limpiar conversación"
              className="px-2.5 py-1.5 rounded-lg bg-surface-container border border-outline-variant text-[11px] font-bold text-on-surface-variant hover:text-on-surface flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[15px]">delete_sweep</span>
              <span className="hidden sm:inline">Limpiar</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setKeyDraft(apiKey);
              setShowSettingsPanel((s) => !s);
            }}
            title="API Key y modelo"
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition-colors ${
              showSettingsPanel
                ? 'bg-primary/15 border-primary/40 text-primary'
                : 'bg-surface-container border-outline-variant text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[15px]">key</span>
            <span className="hidden sm:inline">Ajustes</span>
          </button>
        </div>
      </div>

      {/* Panel desplegable de API key y modelo */}
      {showSettingsPanel && (
        <div className="my-2.5 p-3 bg-surface-container border border-outline-variant rounded-xl space-y-3 shrink-0 animate-fade-in">
          <div className="space-y-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
              Modelo de Gemini
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {GEMINI_MODELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleChangeModel(m.id)}
                  className={`px-2.5 py-2 rounded-lg border text-[11px] font-bold text-left transition-all ${
                    model === m.id
                      ? 'bg-primary/15 border-primary text-primary'
                      : 'bg-surface-container-lowest border-outline-variant text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSaveKey} className="space-y-2">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
              API Key (solo en este dispositivo)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={keyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full h-9 bg-surface-container-lowest border border-outline-variant text-on-surface rounded-lg pl-2.5 pr-8 text-xs font-mono focus:outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {showKey ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
              <button
                type="submit"
                className="px-3 h-9 bg-primary text-on-primary font-bold rounded-lg text-xs"
              >
                Guardar
              </button>
              <button
                type="button"
                onClick={handleRemoveKey}
                title="Quitar key"
                className="px-2.5 h-9 bg-error/10 border border-error/30 text-error font-bold rounded-lg text-xs"
              >
                <span className="material-symbols-outlined text-[16px]">delete</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Área de mensajes */}
      <div className="flex-1 overflow-y-auto py-3 space-y-3 pr-0.5">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-3 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
              <span className="material-symbols-outlined text-2xl">query_stats</span>
            </div>
            <div className="space-y-1 max-w-sm">
              <h3 className="text-sm font-headline font-bold text-on-surface">
                Pregúntame sobre tus números reales
              </h3>
              <p className="text-xs text-on-surface-variant">
                Consulto directo tus ventas, canales, inventario FIFO y gastos. También puedes
                pedirme registrar una venta o gasto con confirmación.
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2 max-w-md pt-1">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => handleSend(q.prompt)}
                  className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant hover:border-primary/60 text-xs font-semibold text-on-surface transition-all active:scale-95"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-3.5 py-2.5 ${
                    isUser
                      ? 'bg-primary text-on-primary rounded-br-sm'
                      : msg.error
                      ? 'bg-error/10 border border-error/30 text-error rounded-bl-sm'
                      : 'bg-surface-container border border-outline-variant/70 text-on-surface rounded-bl-sm w-full'
                  }`}
                >
                  {isUser ? (
                    <p className="text-xs font-medium whitespace-pre-wrap">{msg.text}</p>
                  ) : (
                    <>
                      {renderFormattedText(msg.text)}
                      {msg.blocks && msg.blocks.length > 0 && (
                        <AgentDataCards
                          blocks={msg.blocks}
                          displayCurrency={settings.displayCurrency}
                          exchangeRate={settings.exchangeRate}
                          onConfirmProposal={handleConfirmProposal}
                          onCancelProposal={handleCancelProposal}
                        />
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-surface-container border border-outline-variant/70 rounded-2xl rounded-bl-sm px-3.5 py-2.5 flex items-center gap-2 text-xs text-on-surface-variant">
              <span className="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              Calculando datos reales de tu negocio...
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input de chat */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="pt-2 border-t border-outline-variant/40 flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isLoading}
          placeholder="Pregunta por tus ventas, canales, stock o registra una venta..."
          className="flex-1 h-11 bg-surface-container border border-outline-variant text-on-surface rounded-xl px-3.5 text-xs focus:outline-none focus:border-primary disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="w-11 h-11 rounded-xl bg-primary text-on-primary flex items-center justify-center shadow-sm hover:opacity-95 active:scale-95 transition-all disabled:opacity-40 disabled:pointer-events-none shrink-0"
          title="Enviar"
        >
          <span className="material-symbols-outlined text-[20px]">send</span>
        </button>
      </form>
    </div>
  );
};
