import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { LogOut, UserCheck, Shield, Key } from 'lucide-react';
import { ExportExcelModal } from './ExportExcelModal';
import { VitrinaPanel } from '../vitrina/VitrinaPanel';
import { AgentApiPanel } from '../agente/AgentApiPanel';
import {
  ACCENT_THEMES,
  BACKGROUND_THEMES,
  CHART_TYPE_OPTIONS,
  DEFAULT_METRIC_COLORS,
  METRIC_SWATCHES,
  THEME_PRESETS,
  normalizeChartType,
  resolveChartConfig,
  resolveMetricColors,
} from '../../lib/theme';
import type { ChartConfig, ChartType, MetricColors } from '../../types';

interface ConfiguracionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAuth: () => void;
  focusSection?: 'general' | 'agent-api' | null;
}

export const ConfiguracionModal: React.FC<ConfiguracionModalProps> = ({
  isOpen,
  onClose,
  onOpenAuth,
  focusSection = null,
}) => {
  const {
    settings,
    updateSettings,
    resetToSeedData,
    clearAllData,
    businesses,
    currentBusinessId,
    businessLoading,
    createBusiness,
    switchBusiness,
  } = useApp();
  const { user, logout } = useAuth();

  const [businessName, setBusinessName] = useState(settings?.businessName || 'Margen');
  const [displayCurrency, setDisplayCurrency] = useState(settings?.displayCurrency || 'MXN');
  const [exchangeRate, setExchangeRate] = useState(
    (settings?.exchangeRate ?? 20).toString()
  );
  const [minStockDefault, setMinStockDefault] = useState(
    (settings?.defaultMinStock ?? 2).toString()
  );
  const [primaryColor, setPrimaryColor] = useState(settings?.primaryColor || 'emerald');
  const [backgroundColor, setBackgroundColor] = useState(settings?.backgroundColor || 'dark');
  const [metricColors, setMetricColors] = useState<MetricColors>(() =>
    resolveMetricColors(settings?.metricColors)
  );
  const [chartType, setChartType] = useState<ChartType>(() =>
    normalizeChartType(settings?.chartType)
  );
  const [chartConfig, setChartConfig] = useState<ChartConfig>(() =>
    resolveChartConfig(settings?.chartConfig)
  );

  // Excel Modal state
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);

  // Sync state when settings or isOpen changes
  useEffect(() => {
    if (isOpen && settings) {
      setBusinessName(settings.businessName || 'Margen');
      setDisplayCurrency(settings.displayCurrency || 'MXN');
      setExchangeRate((settings.exchangeRate ?? 20).toString());
      setMinStockDefault((settings.defaultMinStock ?? 2).toString());
      setPrimaryColor(settings.primaryColor || 'emerald');
      setBackgroundColor(settings.backgroundColor || 'dark');
      setMetricColors(resolveMetricColors(settings.metricColors));
      setChartType(normalizeChartType(settings.chartType));
      setChartConfig(resolveChartConfig(settings.chartConfig));
    }
  }, [isOpen, settings]);

  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  // Word confirmation state
  const [clearTypedWord, setClearTypedWord] = useState('');
  const [resetTypedWord, setResetTypedWord] = useState('');

  // Loading states
  const [isSaving, setIsSaving] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [loadingStepText, setLoadingStepText] = useState('');
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  // Multi-business state
  const [newBusinessName, setNewBusinessName] = useState('');
  const [isCreatingBusiness, setIsCreatingBusiness] = useState(false);
  const [businessError, setBusinessError] = useState<string | null>(null);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [newChannelName, setNewChannelName] = useState('');
  const [channelError, setChannelError] = useState<string | null>(null);
  const agentApiRef = React.useRef<HTMLDivElement | null>(null);

  // Desplaza directo al panel de API cuando se abre desde el acceso rápido de Más Opciones
  useEffect(() => {
    if (!isOpen || focusSection !== 'agent-api') return;
    const timer = setTimeout(() => {
      agentApiRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => clearTimeout(timer);
  }, [isOpen, focusSection]);

  if (!isOpen) return null;

  const handleCreateBusiness = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    const trimmed = newBusinessName.trim();
    if (!trimmed) {
      setBusinessError('Escribe un nombre para el negocio.');
      return;
    }
    if (isCreatingBusiness || businessLoading) return;

    setBusinessError(null);
    setIsCreatingBusiness(true);
    try {
      await createBusiness(trimmed);
      setNewBusinessName('');
    } catch (err) {
      console.error('Error creating business:', err);
      setBusinessError('No se pudo crear el negocio. Intenta de nuevo.');
    } finally {
      setIsCreatingBusiness(false);
    }
  };

  const handleSwitchBusiness = async (id: string) => {
    if (id === currentBusinessId || switchingId || businessLoading) return;
    setBusinessError(null);
    setSwitchingId(id);
    try {
      await switchBusiness(id);
      onClose();
    } catch (err) {
      console.error('Error switching business:', err);
      setBusinessError('No se pudo cambiar de negocio. Intenta de nuevo.');
    } finally {
      setSwitchingId(null);
    }
  };

  const salesChannels = settings?.salesChannels ?? [];

  // Agrega un canal de venta personalizado al negocio activo
  const handleAddChannel = (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    const trimmed = newChannelName.trim();
    if (!trimmed) {
      setChannelError('Escribe el nombre del canal (ej. WhatsApp, Instagram).');
      return;
    }
    const exists = salesChannels.some((c) => c.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      setChannelError('Ese canal ya existe.');
      return;
    }
    updateSettings({ salesChannels: [...salesChannels, trimmed] });
    setNewChannelName('');
    setChannelError(null);
  };

  // Elimina un canal de la lista (las ventas anteriores conservan su nombre histórico)
  const handleRemoveChannel = (channelName: string) => {
    updateSettings({
      salesChannels: salesChannels.filter((c) => c !== channelName),
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 300));
    updateSettings({
      businessName: businessName.trim() || 'Margen',
      displayCurrency,
      exchangeRate: parseFloat(exchangeRate) || 20.0,
      defaultMinStock: parseInt(minStockDefault) || 2,
      primaryColor,
      backgroundColor,
      metricColors,
      chartType,
      chartConfig,
    });
    setIsSaving(false);
    onClose();
  };

  const handleResetData = async () => {
    if (resetTypedWord.toUpperCase() !== 'DEMO') return;
    setIsResetting(true);
    setLoadingStepText('Restableciendo categorías y catálogo...');
    await new Promise((r) => setTimeout(r, 400));
    setLoadingStepText('Generando lotes de mercancía y ventas de ejemplo...');
    await new Promise((r) => setTimeout(r, 400));
    resetToSeedData();
    setIsResetting(false);
    setConfirmReset(false);
    setResetTypedWord('');
    setActionSuccessMessage('¡Datos de demostración cargados con éxito!');
    setTimeout(() => {
      setActionSuccessMessage(null);
      onClose();
    }, 1200);
  };

  const handleClearData = async () => {
    if (clearTypedWord.toUpperCase() !== 'VACIAR') return;
    setIsClearing(true);
    setLoadingStepText('Conectando y preparando limpieza...');
    await new Promise((r) => setTimeout(r, 350));
    setLoadingStepText('Eliminando catálogo de productos y lotes...');
    await new Promise((r) => setTimeout(r, 350));
    setLoadingStepText('Borrando historial de ventas, gastos y ajustes...');
    await clearAllData();
    setIsClearing(false);
    setConfirmClear(false);
    setClearTypedWord('');
    setActionSuccessMessage('¡Base de datos limpiada! Tu inventario está en $0.');
    setTimeout(() => {
      setActionSuccessMessage(null);
      onClose();
    }, 1400);
  };

  const handleLogout = async () => {
    await logout();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div className="bg-surface-container-high border border-outline-variant w-full max-w-md rounded-t-2xl sm:rounded-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-outline-variant flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <span className="material-symbols-outlined text-lg">settings</span>
            </div>
            <div>
              <h2 className="text-sm font-headline font-bold text-on-surface">
                Configuración del Negocio
              </h2>
              <p className="text-[10px] text-on-surface-variant">
                Negocios, moneda, usuario y base de datos
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-base">close</span>
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4 text-xs overflow-y-auto flex-1">
          {/* Mis Negocios */}
          <div className="p-3 bg-surface-container border border-outline/30 rounded-xl space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-on-surface-variant uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[14px] text-primary">storefront</span>
                Mis Negocios
              </span>
              {businessLoading ? (
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-primary animate-pulse">
                  <span className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  Cargando...
                </span>
              ) : (
                <span className="text-[10px] text-on-surface-variant font-medium">
                  {businesses.length} {businesses.length === 1 ? 'negocio' : 'negocios'}
                </span>
              )}
            </div>

            {/* Lista de negocios */}
            {businesses.length === 0 && !businessLoading ? (
              <p className="text-[11px] text-on-surface-variant pt-1">
                Aún no tienes negocios creados. Crea el primero aquí abajo.
              </p>
            ) : (
              <div className="space-y-1.5 pt-0.5">
                {businesses.map((biz) => {
                  const isActive = biz.id === currentBusinessId;
                  const isSwitching = switchingId === biz.id;
                  return (
                    <div
                      key={biz.id}
                      className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border transition-all ${
                        isActive
                          ? 'bg-primary/10 border-primary/40'
                          : 'bg-surface-container-highest/50 border-outline-variant hover:border-outline'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span
                          className={`material-symbols-outlined text-[16px] shrink-0 ${
                            isActive ? 'text-primary' : 'text-on-surface-variant'
                          }`}
                        >
                          {isActive ? 'check_circle' : 'storefront'}
                        </span>
                        <span
                          className={`text-[11px] font-bold truncate ${
                            isActive ? 'text-on-surface' : 'text-on-surface-variant'
                          }`}
                        >
                          {biz.nombre}
                        </span>
                      </div>

                      {isActive ? (
                        <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-primary/15 text-primary border border-primary/30">
                          Activo
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSwitchBusiness(biz.id)}
                          disabled={isSwitching || businessLoading || switchingId !== null}
                          className="shrink-0 px-2.5 py-1 rounded-lg bg-surface-container border border-outline-variant text-[10px] font-bold text-on-surface hover:border-primary hover:text-primary transition-all disabled:opacity-50 disabled:pointer-events-none flex items-center gap-1"
                        >
                          {isSwitching ? (
                            <>
                              <span className="w-2.5 h-2.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                              Abriendo...
                            </>
                          ) : (
                            'Seleccionar'
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Crear negocio */}
            <div className="pt-1 border-t border-outline-variant/40 space-y-1.5">
              <label className="block font-bold text-on-surface-variant uppercase tracking-wider text-[9px] mt-1">
                Crear nuevo negocio
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newBusinessName}
                  maxLength={60}
                  placeholder="Nombre del negocio"
                  onChange={(e) => {
                    setNewBusinessName(e.target.value);
                    if (businessError) setBusinessError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateBusiness(e);
                  }}
                  className="flex-1 min-w-0 h-9 bg-surface-container-highest border border-outline-variant text-on-surface rounded-lg px-3 font-bold text-[11px] placeholder:font-medium placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => handleCreateBusiness()}
                  disabled={isCreatingBusiness || businessLoading}
                  className="shrink-0 px-3 h-9 bg-primary text-on-primary font-bold rounded-lg shadow-sm hover:opacity-95 active:scale-95 transition-all text-[11px] flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:pointer-events-none"
                >
                  {isCreatingBusiness ? (
                    <>
                      <span className="w-3 h-3 border-2 border-on-primary border-t-transparent rounded-full animate-spin" />
                      Creando...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-[14px]">add_business</span>
                      Crear negocio
                    </>
                  )}
                </button>
              </div>
              <p className="text-[9px] text-on-surface-variant">
                Cada negocio mantiene su propio inventario, ventas y configuración.
              </p>
              {businessError && (
                <p className="text-[10px] text-error font-bold animate-fade-in flex items-center gap-1">
                  <span className="material-symbols-outlined text-[13px]">error</span>
                  {businessError}
                </p>
              )}
            </div>
          </div>

          {/* Vitrina virtual (pública) */}
          <VitrinaPanel />

          {/* Canales de Venta */}
          <div className="p-3 bg-surface-container border border-outline/30 rounded-xl space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-on-surface-variant uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[14px] text-primary">campaign</span>
                Canales de Venta
              </span>
              <span className="text-[10px] text-on-surface-variant font-medium">
                {salesChannels.length} {salesChannels.length === 1 ? 'canal' : 'canales'}
              </span>
            </div>

            {salesChannels.length === 0 ? (
              <p className="text-[11px] text-on-surface-variant">
                Agrega por dónde vendes (ej. WhatsApp, Instagram, Mercado Libre, Local) para seleccionarlo rápido al registrar una venta.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {salesChannels.map((canal) => (
                  <span
                    key={canal}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/30 text-on-surface text-[11px] font-bold"
                  >
                    {canal}
                    <button
                      type="button"
                      onClick={() => handleRemoveChannel(canal)}
                      title={`Eliminar ${canal}`}
                      className="text-on-surface-variant hover:text-error transition-colors flex items-center"
                    >
                      <span className="material-symbols-outlined text-[14px]">close</span>
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex gap-2 pt-0.5">
              <input
                type="text"
                value={newChannelName}
                maxLength={40}
                placeholder="Nuevo canal (ej. WhatsApp, Tienda...)"
                onChange={(e) => {
                  setNewChannelName(e.target.value);
                  if (channelError) setChannelError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddChannel(e);
                }}
                className="flex-1 min-w-0 h-9 bg-surface-container-highest border border-outline-variant text-on-surface rounded-lg px-3 font-bold text-[11px] placeholder:font-medium placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={() => handleAddChannel()}
                className="shrink-0 px-3 h-9 bg-primary text-on-primary font-bold rounded-lg shadow-sm hover:opacity-95 active:scale-95 transition-all text-[11px] flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[14px]">add</span>
                Agregar
              </button>
            </div>
            {channelError && (
              <p className="text-[10px] text-error font-bold flex items-center gap-1">
                <span className="material-symbols-outlined text-[13px]">error</span>
                {channelError}
              </p>
            )}
          </div>

          {/* API de lectura para agente IA */}
          <div ref={agentApiRef}>
            <AgentApiPanel />
          </div>

          {/* Auth Section */}
          <div className="p-3 bg-surface-container border border-outline/30 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-on-surface-variant uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-primary" />
                Cuenta y Base de Datos
              </span>
              {user ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20">
                  <UserCheck className="w-3 h-3" /> Nube Sincronizada
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  Modo Local
                </span>
              )}
            </div>

            {user ? (
              <div className="space-y-2 pt-1">
                <p className="text-xs text-on-surface font-semibold truncate">
                  {user.displayName ? `${user.displayName} (${user.email})` : user.email}
                </p>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full py-2 bg-error/10 hover:bg-error/20 text-error border border-error/30 font-bold rounded-lg transition-all text-xs flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" /> Cerrar Sesión
                </button>
              </div>
            ) : (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] text-on-surface-variant">
                  Inicia sesión para guardar tu información en la nube con base de datos propia.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="w-full py-2 bg-primary text-on-primary font-bold rounded-lg shadow-sm hover:opacity-95 transition-all text-xs flex items-center justify-center gap-1.5"
                >
                  <Key className="w-3.5 h-3.5" /> Iniciar Sesión / Registrarse
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="block font-bold text-on-surface-variant uppercase tracking-wider text-[10px] mb-1">
              Nombre de la Marca / Negocio
            </label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full h-10 bg-surface-container border border-outline-variant text-on-surface rounded-lg px-3 font-bold text-xs focus:outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-on-surface-variant uppercase tracking-wider text-[10px] mb-1">
                Moneda de Visualización
              </label>
              <select
                value={displayCurrency}
                onChange={(e) => setDisplayCurrency(e.target.value as 'MXN' | 'USD')}
                className="w-full h-10 bg-surface-container border border-outline-variant text-on-surface rounded-lg px-2.5 text-xs focus:outline-none focus:border-primary"
              >
                <option value="MXN">MXN (Pesos Mexicanos)</option>
                <option value="USD">USD (Dólares US)</option>
              </select>
              <p className="text-[9px] text-on-surface-variant mt-1">
                MXN es la moneda contable base. USD es preferencia visual.
              </p>
            </div>

            <div>
              <label className="block font-bold text-on-surface-variant uppercase tracking-wider text-[10px] mb-1">
                Tipo de Cambio (1 USD = MXN)
              </label>
              <input
                type="number"
                step="0.01"
                value={exchangeRate}
                onChange={(e) => setExchangeRate(e.target.value)}
                className="w-full h-10 bg-surface-container border border-outline-variant text-on-surface rounded-lg px-3 text-right font-bold focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-on-surface-variant uppercase tracking-wider text-[10px] mb-1">
              Stock Mínimo Default para Alertas
            </label>
            <input
              type="number"
              min="0"
              value={minStockDefault}
              onChange={(e) => setMinStockDefault(e.target.value)}
              className="w-full h-10 bg-surface-container border border-outline-variant text-on-surface rounded-lg px-3 font-bold focus:outline-none focus:border-primary"
            />
          </div>

          {/* Tipo de Gráficas y Personalización */}
          <div className="p-3 bg-surface-container border border-outline/30 rounded-xl space-y-3">
            <label className="block font-bold text-on-surface-variant uppercase tracking-wider text-[10px] flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[14px] text-primary">bar_chart</span>
              Gráficas y Visualización de Datos
            </label>

            <div className="grid grid-cols-2 gap-2">
              {CHART_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setChartType(opt.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all flex flex-col gap-1 ${
                    chartType === opt.id
                      ? 'bg-primary text-on-primary border-primary shadow-sm'
                      : 'bg-surface-container-highest/40 text-on-surface border-outline-variant hover:border-primary/50'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <span className="material-symbols-outlined text-[17px]">{opt.icon}</span>
                    <span className="truncate">{opt.name}</span>
                  </div>
                  <span
                    className={`text-[9px] leading-snug ${
                      chartType === opt.id ? 'opacity-85' : 'text-on-surface-variant'
                    }`}
                  >
                    {opt.desc}
                  </span>
                </button>
              ))}
            </div>

            {/* Opciones de visualización */}
            <div className="pt-2 border-t border-outline-variant/40 space-y-2">
              <span className="block font-bold text-on-surface-variant uppercase tracking-wider text-[9px]">
                Series y Detalles Visibles
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { key: 'showIngresos', label: 'Ingresos', color: metricColors.ingreso },
                    { key: 'showGastos', label: 'Gastos', color: metricColors.gasto },
                    { key: 'showGanancia', label: 'Ganancia', color: metricColors.ganancia },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() =>
                      setChartConfig((prev) => {
                        const next = { ...prev, [s.key]: !prev[s.key] };
                        if (!next.showIngresos && !next.showGastos && !next.showGanancia) return prev;
                        return next;
                      })
                    }
                    className={`px-2.5 py-1 rounded-full border text-[10px] font-bold flex items-center gap-1.5 transition-all ${
                      chartConfig[s.key]
                        ? 'bg-surface-container-highest border-outline text-on-surface'
                        : 'border-outline-variant/50 text-on-surface-variant/50 opacity-50'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: s.color }}
                    />
                    {s.label}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setChartConfig((prev) => ({ ...prev, showValues: !prev.showValues }))
                  }
                  className={`px-2.5 py-1 rounded-full border text-[10px] font-bold transition-all ${
                    chartConfig.showValues
                      ? 'bg-primary/15 border-primary/40 text-primary'
                      : 'border-outline-variant text-on-surface-variant'
                  }`}
                >
                  Mostrar Valores $
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setChartConfig((prev) => ({ ...prev, showGrid: !prev.showGrid }))
                  }
                  className={`px-2.5 py-1 rounded-full border text-[10px] font-bold transition-all ${
                    chartConfig.showGrid
                      ? 'bg-primary/15 border-primary/40 text-primary'
                      : 'border-outline-variant text-on-surface-variant'
                  }`}
                >
                  Líneas Guía
                </button>
              </div>
            </div>
          </div>

          {/* Colores de Ingreso, Gasto y Ganancia */}
          <div className="p-3 bg-surface-container border border-outline/30 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-bold text-on-surface-variant uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[14px] text-primary">colorize</span>
                Colores: Ingreso · Gasto · Ganancia
              </label>
              <button
                type="button"
                onClick={() => setMetricColors({ ...DEFAULT_METRIC_COLORS })}
                className="text-[10px] font-bold text-primary hover:underline"
              >
                Restablecer
              </button>
            </div>

            {/* Vista previa rápida */}
            <div className="grid grid-cols-3 gap-2 p-2 rounded-lg bg-surface-container-highest/30 border border-outline-variant/40">
              {(
                [
                  { key: 'ingreso', label: 'Ingreso', sample: '$4,800' },
                  { key: 'gasto', label: 'Gasto', sample: '$1,900' },
                  { key: 'ganancia', label: 'Ganancia', sample: '+$2,900' },
                ] as const
              ).map((item) => (
                <div key={item.key} className="text-center space-y-1">
                  <div
                    className="h-1.5 rounded-full mx-auto w-10"
                    style={{ backgroundColor: metricColors[item.key] }}
                  />
                  <span
                    className="block text-[9px] font-bold uppercase"
                    style={{ color: metricColors[item.key] }}
                  >
                    {item.label}
                  </span>
                  <span className="block text-[10px] font-extrabold text-on-surface">
                    {item.sample}
                  </span>
                </div>
              ))}
            </div>

            {(
              [
                { key: 'ingreso', label: 'Color de Ingresos' },
                { key: 'gasto', label: 'Color de Gastos' },
                { key: 'ganancia', label: 'Color de Ganancia' },
              ] as const
            ).map((row) => (
              <div key={row.key} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-on-surface-variant">{row.label}</span>
                  <label className="flex items-center gap-1.5 cursor-pointer text-[10px] font-mono text-on-surface-variant">
                    <span>{metricColors[row.key]}</span>
                    <input
                      type="color"
                      value={metricColors[row.key]}
                      onChange={(e) =>
                        setMetricColors((prev) => ({ ...prev, [row.key]: e.target.value }))
                      }
                      className="w-6 h-6 rounded border border-outline-variant bg-transparent cursor-pointer"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {METRIC_SWATCHES.map((hex) => {
                    const active = metricColors[row.key].toLowerCase() === hex.toLowerCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          setMetricColors((prev) => ({ ...prev, [row.key]: hex }))
                        }
                        style={{ backgroundColor: hex }}
                        className={`w-5 h-5 rounded-full transition-transform ${
                          active ? 'ring-2 ring-white scale-110' : 'opacity-80 hover:opacity-100'
                        }`}
                        title={hex}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Temas Rápidos (Presets completos de 1 toque) */}
          <div className="space-y-2">
            <label className="block font-bold text-on-surface-variant uppercase tracking-wider text-[10px] flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[14px] text-primary">auto_awesome</span>
              Temas Rápidos (Combinaciones Listas)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {THEME_PRESETS.map((preset) => {
                const bgObj = BACKGROUND_THEMES.find((b) => b.id === preset.backgroundColor);
                const accObj = ACCENT_THEMES.find((a) => a.id === preset.primaryColor);
                const isSelected =
                  primaryColor === preset.primaryColor &&
                  backgroundColor === preset.backgroundColor;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setPrimaryColor(preset.primaryColor);
                      setBackgroundColor(preset.backgroundColor);
                      setMetricColors({ ...preset.metricColors });
                    }}
                    className={`p-2 rounded-xl border text-left transition-all space-y-1.5 ${
                      isSelected
                        ? 'border-primary bg-primary/10 ring-1 ring-primary'
                        : 'border-outline-variant bg-surface-container hover:border-outline'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/25"
                        style={{ backgroundColor: bgObj?.bg }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/25"
                        style={{ backgroundColor: accObj?.hex }}
                      />
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: preset.metricColors.ingreso }}
                      />
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: preset.metricColors.gasto }}
                      />
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: preset.metricColors.ganancia }}
                      />
                    </div>
                    <span className="block text-[11px] font-bold text-on-surface truncate">
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color Principal y Accent */}
          <div>
            <label className="block font-bold text-on-surface-variant uppercase tracking-wider text-[10px] mb-2 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[14px] text-primary">palette</span>
              Color Principal y Accent ({ACCENT_THEMES.length})
            </label>
            <div className="grid grid-cols-3 gap-2">
              {ACCENT_THEMES.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPrimaryColor(opt.id)}
                  className={`p-2 rounded-xl border flex items-center gap-2 transition-all ${
                    primaryColor === opt.id
                      ? 'border-primary bg-primary/10 shadow-sm ring-1 ring-primary'
                      : 'border-outline-variant bg-surface-container hover:border-outline'
                  }`}
                >
                  <div
                    className="w-3.5 h-3.5 rounded-full border border-white/20 shrink-0"
                    style={{ backgroundColor: opt.hex }}
                  />
                  <span className="text-[11px] font-bold text-on-surface truncate">{opt.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Color de Fondo (Oscuros y Claros) */}
          <div>
            <label className="block font-bold text-on-surface-variant uppercase tracking-wider text-[10px] mb-2 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[14px] text-primary">format_paint</span>
              Tema de Fondo (Oscuros y Claros)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {BACKGROUND_THEMES.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBackgroundColor(opt.id)}
                  className={`p-2 rounded-xl border flex items-center gap-2 transition-all ${
                    backgroundColor === opt.id
                      ? 'border-primary bg-primary/10 shadow-sm ring-1 ring-primary'
                      : 'border-outline-variant bg-surface-container hover:border-outline'
                  }`}
                >
                  <div
                    className="w-3.5 h-3.5 rounded-full border border-outline shrink-0"
                    style={{ backgroundColor: opt.bg }}
                  />
                  <span className="text-[11px] font-bold text-on-surface truncate">{opt.name}</span>
                </button>
              ))}
            </div>
            <p className="text-[9px] text-on-surface-variant mt-1">
              Incluye modos AMOLED, oscuros de alto contraste y 2 temas claros para exteriores.
            </p>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSaving || isClearing || isResetting || isCreatingBusiness}
              className="w-full py-3 bg-primary text-on-primary font-bold rounded-xl shadow-lg shadow-primary/20 hover:opacity-95 active:scale-95 transition-all text-xs flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <div className="w-4 h-4 border-2 border-on-primary border-t-transparent rounded-full animate-spin"></div>
                  <span>Guardando cambios...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-base">save</span>
                  <span>Guardar Configuración</span>
                </>
              )}
            </button>
          </div>

          {/* Success toast notification overlay inside form */}
          {actionSuccessMessage && (
            <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-center animate-fade-in flex items-center justify-center gap-2 text-emerald-400 font-bold text-xs">
              <span className="material-symbols-outlined text-lg">check_circle</span>
              <span>{actionSuccessMessage}</span>
            </div>
          )}

          {/* Dynamic Loading Overlay during Heavy Operation */}
          {(isClearing || isResetting) && (
            <div className="p-5 bg-surface-container-highest/90 border border-outline-variant/60 rounded-xl text-center space-y-3 animate-fade-in">
              <div className="flex justify-center">
                <div className="w-10 h-10 border-3 border-primary border-t-transparent rounded-full animate-spin"></div>
              </div>
              <div>
                <h4 className="font-bold text-sm text-on-surface">Procesando Operación...</h4>
                <p className="text-xs text-primary font-medium mt-1 animate-pulse">
                  {loadingStepText}
                </p>
              </div>
            </div>
          )}

          {/* Exportar Resumen Excel */}
          <div className="border-t border-outline-variant/30 pt-4 mt-4 space-y-2">
            <span className="block font-bold text-on-surface-variant uppercase tracking-wider text-[10px] flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[14px] text-emerald-400">description</span>
              Reportes y Hojas de Cálculo (Excel)
            </span>

            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-xs text-on-surface">Descargar Resumen Mensual (.xlsx)</h4>
                  <p className="text-[10px] text-on-surface-variant">
                    Genera un documento Excel oficial con encabezado de {businessName || 'tu marca'}, resumen ejecutivo, ventas, inventario y gastos.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsExcelModalOpen(true)}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg transition-all text-xs flex items-center justify-center gap-2 shadow-sm"
              >
                <span className="material-symbols-outlined text-base">download</span>
                <span>Configurar y Descargar Excel</span>
              </button>
            </div>
          </div>

          {/* Reset / Clear Data Section */}
          <div className="border-t border-outline-variant/30 pt-4 mt-4 space-y-3">
            <span className="block font-bold text-on-surface-variant uppercase tracking-wider text-[10px]">
              Gestión de Datos e Inventario
            </span>

            {/* Clear All Data */}
            {confirmClear ? (
              <div className="p-3.5 rounded-xl bg-error/10 border border-error/30 space-y-3 animate-fade-in">
                <div className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-error text-lg mt-0.5">warning</span>
                  <div>
                    <p className="text-error font-bold text-[11px]">
                      ¡Atención! Esta acción eliminará permanentemente todos tus productos, lotes de compras, ventas y gastos registrados.
                    </p>
                    <p className="text-[10px] text-on-surface-variant mt-1">
                      Para confirmar, escribe la palabra <strong className="text-error font-mono">VACIAR</strong> abajo:
                    </p>
                  </div>
                </div>

                <input
                  type="text"
                  placeholder='Escribe "VACIAR" para confirmar'
                  value={clearTypedWord}
                  onChange={(e) => setClearTypedWord(e.target.value)}
                  className="w-full h-9 bg-surface-container border border-error/40 text-on-surface rounded-lg px-3 font-mono font-bold text-xs focus:outline-none focus:border-error"
                />

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={clearTypedWord.toUpperCase() !== 'VACIAR' || isClearing}
                    onClick={handleClearData}
                    className="flex-1 py-2 bg-error text-on-error font-bold rounded-lg text-xs flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:pointer-events-none transition-all shadow-md"
                  >
                    <span className="material-symbols-outlined text-sm">delete_forever</span>
                    Confirmar y Vaciar Todo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmClear(false);
                      setClearTypedWord('');
                    }}
                    className="px-3 py-2 bg-surface-container border border-outline-variant text-on-surface rounded-lg text-xs hover:bg-surface-variant transition-colors"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setConfirmClear(true);
                  setConfirmReset(false);
                }}
                className="w-full py-2.5 bg-error/10 text-error border border-error/30 font-bold rounded-xl hover:bg-error/20 transition-colors text-xs flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">delete_sweep</span>
                Vaciar Inventario (Empezar en Limpio)
              </button>
            )}

            {/* Load Seed Data */}
            {confirmReset ? (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3 animate-fade-in">
                <div className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-amber-400 text-lg mt-0.5">help</span>
                  <div>
                    <p className="text-amber-400 font-bold text-[11px]">
                      ¿Restablecer el inventario cargando datos de demostración de prueba (AirPods, Fundas, etc.)?
                    </p>
                    <p className="text-[10px] text-on-surface-variant mt-1">
                      Para confirmar, escribe la palabra <strong className="text-amber-400 font-mono">DEMO</strong> abajo:
                    </p>
                  </div>
                </div>

                <input
                  type="text"
                  placeholder='Escribe "DEMO" para confirmar'
                  value={resetTypedWord}
                  onChange={(e) => setResetTypedWord(e.target.value)}
                  className="w-full h-9 bg-surface-container border border-amber-500/40 text-on-surface rounded-lg px-3 font-mono font-bold text-xs focus:outline-none focus:border-amber-400"
                />

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={resetTypedWord.toUpperCase() !== 'DEMO' || isResetting}
                    onClick={handleResetData}
                    className="flex-1 py-2 bg-amber-500 text-slate-950 font-bold rounded-lg text-xs flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:pointer-events-none transition-all shadow-md"
                  >
                    <span className="material-symbols-outlined text-sm">restore</span>
                    Confirmar y Cargar Demo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      setResetTypedWord('');
                    }}
                    className="px-3 py-2 bg-surface-container border border-outline-variant text-on-surface rounded-lg text-xs hover:bg-surface-variant transition-colors"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(true);
                  setConfirmClear(false);
                }}
                className="w-full py-2.5 bg-surface-container text-on-surface-variant border border-outline-variant font-medium rounded-xl hover:text-on-surface transition-colors text-xs flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">restore</span>
                Cargar Datos de Ejemplo (Demo)
              </button>
            )}
          </div>
        </form>

        <ExportExcelModal
          isOpen={isExcelModalOpen}
          onClose={() => setIsExcelModalOpen(false)}
        />
      </div>
    </div>
  );
};
