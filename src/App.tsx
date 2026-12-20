import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Header } from './components/Header';
import { Navbar, TabType } from './components/Navbar';
import { SplashScreen } from './components/SplashScreen';
import { InicioView } from './components/views/InicioView';
import { InventarioView } from './components/views/InventarioView';
import { VenderView } from './components/views/VenderView';
import { GraficasView } from './components/views/GraficasView';
import { AgenteView } from './components/views/AgenteView';
import { MasView } from './components/views/MasView';
import { LandingPage } from './components/views/LandingPage';
import { VitrinaView } from './components/views/VitrinaView';
import { useAuth } from './context/AuthContext';
import { useApp } from './context/AppContext';

// Modals
import { NuevaCompraModal } from './components/modals/NuevaCompraModal';
import { NuevoGastoModal } from './components/modals/NuevoGastoModal';
import { DetalleProductoModal } from './components/modals/DetalleProductoModal';
import { HistorialVentasModal } from './components/modals/HistorialVentasModal';
import { HistorialComprasModal } from './components/modals/HistorialComprasModal';
import { GastosOperativosModal } from './components/modals/GastosOperativosModal';
import { GastoHistoricoModal } from './components/modals/GastoHistoricoModal';
import { AjusteInventarioModal } from './components/modals/AjusteInventarioModal';
import { NuevoProductoModal } from './components/modals/NuevoProductoModal';
import { ConfiguracionModal } from './components/modals/ConfiguracionModal';
import { AuthModal } from './components/modals/AuthModal';
import {
  EditarRegistroModal,
  EditRecordHandler,
  EditableRecord,
  EditableRecordType,
} from './components/modals/EditarRegistroModal';

// URL pública de vitrina: /{slug} (Firebase Hosting reescribe a index.html)
const VITRINA_PATH_REGEX = /^\/([a-z0-9][a-z0-9_-]{2,29})$/;

export const AppContent: React.FC = () => {
  const { user, loading } = useAuth();
  const { businessLoading, currentBusinessId, resetToSeedData } = useApp();
  const [viewMode, setViewMode] = useState<'app' | 'landing'>('app');
  const [activeTab, setActiveTab] = useState<TabType>('inicio');

  // Modo demo: el visitante sin cuenta entra a la app con datos de ejemplo
  const [guestMode, setGuestMode] = useState(false);
  const [demoPending, setDemoPending] = useState(false);

  /** Abre la app en modo invitado y agenda la carga de datos de ejemplo */
  const handleEnterDemo = () => {
    setDemoPending(true);
    setGuestMode(true);
  };

  // Siembra los datos de ejemplo una vez que el negocio invitado terminó de hidratar
  useEffect(() => {
    if (!demoPending || !guestMode || !currentBusinessId || businessLoading) return;
    resetToSeedData();
    setDemoPending(false);
  }, [demoPending, guestMode, currentBusinessId, businessLoading, resetToSeedData]);

  // Mantiene el splash inicial 1150ms para que el logo y el pulso cierren limpio sin frenar la app
  const [minSplashDone, setMinSplashDone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setMinSplashDone(true), 1150);
    return () => clearTimeout(timer);
  }, []);

  // Modo vitrina pública: se renderiza ANTES del gate de auth (sin Header/Navbar)
  const vitrinaSlug = window.location.pathname.match(VITRINA_PATH_REGEX)?.[1];

  // Modal States
  const [isCompraOpen, setIsCompraOpen] = useState(false);
  const [preselectedCompraProduct, setPreselectedCompraProduct] = useState<string | null>(null);
  const [isGastoOpen, setIsGastoOpen] = useState(false);
  const [isHistorialComprasOpen, setIsHistorialComprasOpen] = useState(false);
  const [isHistorialVentasOpen, setIsHistorialVentasOpen] = useState(false);
  const [isGastosOperativosOpen, setIsGastosOperativosOpen] = useState(false);
  const [isGastoHistoricoOpen, setIsGastoHistoricoOpen] = useState(false);
  const [isAjusteInventarioOpen, setIsAjusteInventarioOpen] = useState(false);
  const [isConfiguracionOpen, setIsConfiguracionOpen] = useState(false);
  const [configFocusSection, setConfigFocusSection] = useState<'general' | 'agent-api' | null>(null);
  const [isNuevoProductoOpen, setIsNuevoProductoOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);

  // Selected entities for detail / edit
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [preselectedProductForSale, setPreselectedProductForSale] = useState<string | null>(null);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);

  // Edición genérica de registros (venta / lote / gasto) desde cualquier card de historial
  const [editState, setEditState] = useState<{
    open: boolean;
    type: EditableRecordType;
    recordId: string;
    record: EditableRecord | null;
  }>({ open: false, type: 'venta', recordId: '', record: null });

  /** Monta el modal EditarRegistroModal con el registro seleccionado */
  const editRecord: EditRecordHandler = (type, record) => {
    setEditState({ open: true, type, recordId: record.id, record });
  };

  const tabTitles: Record<TabType, string> = {
    inicio: 'Inicio',
    inventario: 'Inventario',
    agente: 'Agente IA',
    mas: 'Más Opciones',
  };

  const [overlayView, setOverlayView] = useState<'vender' | 'graficas' | null>(null);

  // 0. Vitrina pública /{slug}: visitante sin login, sin chrome de app
  // (después de todos los hooks; pathname es estable sin recarga)
  if (vitrinaSlug) {
    return <VitrinaView slug={vitrinaSlug} />;
  }

  const handleSelectProduct = (productId: string) => {
    setSelectedProductId(productId);
  };

  const handleOpenEditProduct = (productId: string) => {
    setEditingProductId(productId);
    setSelectedProductId(null);
    setIsNuevoProductoOpen(true);
  };

  const handleOpenNewBatchForProduct = (productId: string) => {
    setSelectedProductId(null);
    setIsCompraOpen(true);
  };

  /** Abre el overlay de Venta con un producto preseleccionado (desde Inventario / detalle) */
  const handleOpenVenderConProducto = (productId: string | null) => {
    setSelectedProductId(null);
    setPreselectedProductForSale(productId);
    setOverlayView('vender');
  };

  const isBootLoading = loading || (!!user && businessLoading);
  const showSplash = isBootLoading || !minSplashDone;
  const splashMessage = loading ? 'Cargando Margen...' : 'Sincronizando negocio...';

  return (
    <>
      {/* Una sola instancia montada del Splash para que nunca se reinicie al terminar de cargar Firebase */}
      <AnimatePresence>
        {showSplash && <SplashScreen message={splashMessage} />}
      </AnimatePresence>

      {isBootLoading ? null : !user && !guestMode ? (
        <>
          <LandingPage
            onEnterApp={handleEnterDemo}
            onOpenAuth={() => setIsAuthOpen(true)}
            demo
          />
          <AuthModal
            isOpen={isAuthOpen}
            onClose={() => setIsAuthOpen(false)}
          />
        </>
      ) : viewMode === 'landing' ? (
        <>
          <LandingPage
            onEnterApp={() => setViewMode('app')}
            onOpenAuth={() => setViewMode('app')}
          />
          <AuthModal
            isOpen={isAuthOpen}
            onClose={() => setIsAuthOpen(false)}
          />
        </>
      ) : (
    <div className="min-h-screen bg-background text-on-surface font-sans flex flex-col lg:flex-row items-center lg:items-stretch justify-start antialiased selection:bg-primary selection:text-on-primary">
      {/* Sidebar (desktop) */}
      <div className="hidden lg:block order-first">
        <Navbar activeTab={activeTab} setActiveTab={setActiveTab} variant="sidebar" />
      </div>

      {/* Mobile Shell Frame / full width on desktop */}
      <div className="w-full max-w-md lg:max-w-none lg:flex-1 min-h-screen flex flex-col relative bg-surface border-x border-outline-variant/30 shadow-2xl">
        {/* Top Sticky Header */}
        <Header
          currentTabTitle={tabTitles[activeTab]}
          onOpenSettings={() => setIsConfiguracionOpen(true)}
          onOpenAuth={() => setIsAuthOpen(true)}
        />

        {/* Main View Area con transición sutil al cambiar de vista */}
        <main className="flex-1 pb-6 lg:pb-10 w-full lg:max-w-5xl lg:mx-auto">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={overlayView ?? activeTab}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="w-full"
            >
          {overlayView === null && activeTab === 'inicio' && (
            <InicioView
              onNavigateTab={(tab) => setActiveTab(tab)}
              onOpenVender={(pid) => handleOpenVenderConProducto(pid ?? null)}
              onOpenGraficas={() => setOverlayView('graficas')}
              onOpenCompra={(pid) => { setPreselectedCompraProduct(pid ?? null); setIsCompraOpen(true); }}
              onOpenGasto={() => setIsGastoOpen(true)}
              onSelectProduct={handleSelectProduct}
              onEdit={editRecord}
            />
          )}

          {overlayView === null && activeTab === 'inventario' && (
            <InventarioView
              onSelectProduct={handleSelectProduct}
              onOpenNuevoProducto={() => {
                setEditingProductId(null);
                setIsNuevoProductoOpen(true);
              }}
              onOpenCompra={(pid) => { setPreselectedCompraProduct(pid ?? null); setIsCompraOpen(true); }}
              onOpenVender={(pid) => handleOpenVenderConProducto(pid)}
              onEdit={editRecord}
            />
          )}

          {overlayView === 'vender' && (
            <div className="flex flex-col">
              <div className="p-2">
                <button
                  onClick={() => setOverlayView(null)}
                  className="flex items-center gap-1 text-sm text-on-surface-variant hover:text-on-surface"
                >
                  <span className="material-symbols-outlined">arrow_back</span>
                  Volver
                </button>
              </div>
              <VenderView
                preselectedProductId={preselectedProductForSale}
                onSaleSuccess={() => {
                  setPreselectedProductForSale(null);
                }}
                onGoToHistory={() => {
                  setOverlayView(null);
                  setIsHistorialVentasOpen(true);
                }}
                onOpenNuevoProducto={() => {
                  setEditingProductId(null);
                  setIsNuevoProductoOpen(true);
                }}
                onCloseVender={() => {
                  setOverlayView(null);
                  setPreselectedProductForSale(null);
                }}
                onEdit={editRecord}
              />
            </div>
          )}

          {overlayView === 'graficas' && (
            <div className="flex flex-col">
              <div className="p-2">
                <button
                  onClick={() => setOverlayView(null)}
                  className="flex items-center gap-1 text-sm text-on-surface-variant hover:text-on-surface"
                >
                  <span className="material-symbols-outlined">arrow_back</span>
                  Volver
                </button>
              </div>
              <GraficasView />
            </div>
          )}

          {overlayView === null && activeTab === 'agente' && <AgenteView />}

          {overlayView === null && activeTab === 'mas' && (
            <MasView
              onOpenCompra={(pid) => { setPreselectedCompraProduct(pid ?? null); setIsCompraOpen(true); }}
              onOpenGasto={() => setIsGastoOpen(true)}
              onOpenHistorialCompras={() => setIsHistorialComprasOpen(true)}
              onOpenHistorialVentas={() => setIsHistorialVentasOpen(true)}
              onOpenGastosOperativos={() => setIsGastosOperativosOpen(true)}
              onOpenGastoHistorico={() => setIsGastoHistoricoOpen(true)}
              onOpenAjusteInventario={() => setIsAjusteInventarioOpen(true)}
              onOpenConfiguracion={() => {
                setConfigFocusSection('general');
                setIsConfiguracionOpen(true);
              }}
              onOpenAgentApi={() => {
                setConfigFocusSection('agent-api');
                setIsConfiguracionOpen(true);
              }}
              onOpenGraficas={() => setOverlayView('graficas')}
              onEdit={editRecord}
            />
          )}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Bottom Navigation (móvil/tablet) */}
        <Navbar activeTab={activeTab} setActiveTab={setActiveTab} variant="bottom" />
      </div>

      {/* MODALS */}
      <NuevaCompraModal
        preselectedProductId={preselectedCompraProduct}
        isOpen={isCompraOpen}
        onClose={() => setIsCompraOpen(false)}
        onOpenNuevoProducto={() => {
          setEditingProductId(null);
          setIsNuevoProductoOpen(true);
        }}
        onViewHistorial={() => setIsHistorialComprasOpen(true)}
      />

      <NuevoGastoModal
        isOpen={isGastoOpen}
        onClose={() => setIsGastoOpen(false)}
        onViewHistorial={() => setIsGastoHistoricoOpen(true)}
      />

      <DetalleProductoModal
        productId={selectedProductId}
        onClose={() => setSelectedProductId(null)}
        onOpenEditProduct={handleOpenEditProduct}
        onOpenNewBatchForProduct={handleOpenNewBatchForProduct}
        onOpenVender={(pid) => handleOpenVenderConProducto(pid)}
      />

      <HistorialVentasModal
        isOpen={isHistorialVentasOpen}
        onClose={() => setIsHistorialVentasOpen(false)}
        onEdit={editRecord}
      />

      <HistorialComprasModal
        isOpen={isHistorialComprasOpen}
        onClose={() => setIsHistorialComprasOpen(false)}
        onEdit={editRecord}
      />

      <GastosOperativosModal
        isOpen={isGastosOperativosOpen}
        onClose={() => setIsGastosOperativosOpen(false)}
        onEdit={editRecord}
      />

      <GastoHistoricoModal
        isOpen={isGastoHistoricoOpen}
        onClose={() => setIsGastoHistoricoOpen(false)}
        onEdit={editRecord}
      />

      <AjusteInventarioModal
        isOpen={isAjusteInventarioOpen}
        onClose={() => setIsAjusteInventarioOpen(false)}
      />

      <NuevoProductoModal
        isOpen={isNuevoProductoOpen}
        onClose={() => {
          setIsNuevoProductoOpen(false);
          setEditingProductId(null);
        }}
        editingProductId={editingProductId}
      />

      <ConfiguracionModal
        isOpen={isConfiguracionOpen}
        onClose={() => {
          setIsConfiguracionOpen(false);
          setConfigFocusSection(null);
        }}
        onOpenAuth={() => setIsAuthOpen(true)}
        focusSection={configFocusSection}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
      />

      {/* Edición genérica de registros (venta / lote / gasto) */}
      <EditarRegistroModal
        isOpen={editState.open}
        type={editState.type}
        record={editState.record}
        recordId={editState.recordId}
        onClose={() => setEditState((prev) => ({ ...prev, open: false }))}
      />
    </div>
      )}
    </>
  );
};

export default AppContent;
