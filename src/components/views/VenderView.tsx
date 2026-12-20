import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { ImagenZoom } from '../ImagenZoom';
import {
  formatMoney,
  getProductTotalStock,
  calculateFifoAllocation,
  getLocalDateKey,
} from '../../utils/calculations';
import { Product, SaleExpenseItem } from '../../types';
import { TicketModal } from '../modals/TicketModal';
import { EditRecordHandler } from '../modals/EditarRegistroModal';

interface VenderViewProps {
  preselectedProductId?: string | null;
  onSaleSuccess: () => void;
  onGoToHistory: () => void;
  onOpenNuevoProducto?: () => void;
  onCloseVender?: () => void;
  /** Abre el modal EditarRegistroModal con la venta seleccionada */
  onEdit?: EditRecordHandler;
}

export const VenderView: React.FC<VenderViewProps> = ({
  preselectedProductId,
  onSaleSuccess,
  onGoToHistory,
  onOpenNuevoProducto,
  onCloseVender,
  onEdit,
}) => {
  const {
    settings,
    updateSettings,
    products,
    batches,
    sales,
    addSale,
    cancelSale,
    deleteSale,
    updateSaleDate,
  } = useApp();
  const { displayCurrency, exchangeRate } = settings;
  const salesChannels = settings.salesChannels ?? [];

  const [activeTab, setActiveTab] = useState<'registrar' | 'historial'>('registrar');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState<number | string>(1);
  const [unitPrice, setUnitPrice] = useState<string>('');
  const [selectedChannel, setSelectedChannel] = useState<string>('');
  const [isAddingChannel, setIsAddingChannel] = useState<boolean>(false);
  const [newChannelInput, setNewChannelInput] = useState<string>('');
  const [ubicacion, setUbicacion] = useState<string>('');
  const [isDetectingLocation, setIsDetectingLocation] = useState<boolean>(false);
  const [locationAccuracyM, setLocationAccuracyM] = useState<number | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [expenses, setExpenses] = useState<SaleExpenseItem[]>([]);

  // Últimas ubicaciones usadas en ventas para selección en 1 toque
  const recentLocations = Array.from(
    new Set(
      sales
        .map((s) => s.ubicacion?.trim())
        .filter((u): u is string => Boolean(u))
    )
  ).slice(0, 6);
  const [notes, setNotes] = useState<string>('');
  const [selectedLotIds, setSelectedLotIds] = useState<string[] | null>(null);
  const [allocationModalOpen, setAllocationModalOpen] = useState(false);

  const productBatches = selectedProduct
    ? batches
        .filter((b) => b.productoId === selectedProduct.id && b.cantidadDisponible > 0)
        .sort((a, b) => {
          if (a.fecha !== b.fecha) return a.fecha.localeCompare(b.fecha);
          if (a.createdAt !== b.createdAt) return a.createdAt.localeCompare(b.createdAt);
          return a.id.localeCompare(b.id);
        })
    : [];

  // Sales history tab filters
  const [salesSearch, setSalesSearch] = useState('');
  const [salesFilterState, setSalesFilterState] = useState<'todas' | 'confirmada' | 'cancelada'>('todas');
  const [cancellingSaleId, setCancellingSaleId] = useState<string | null>(null);
  const [cancelMessage, setCancelMessage] = useState<string | null>(null);

  // UI sheets / modals
  const [isProductSheetOpen, setIsProductSheetOpen] = useState<boolean>(false);
  const [sheetSearch, setSheetSearch] = useState<string>('');
  const [isSuccessScreen, setIsSuccessScreen] = useState<boolean>(false);
  const [lastCompletedSaleInfo, setLastCompletedSaleInfo] = useState<{
    saleId: string;
    fecha: string;
    revenue: number;
    profit: number;
    costMXN: number;
    expensesTotalMXN: number;
    productName: string;
    quantity: number;
    unitPrice: number;
    marginPct: number;
    metodo: string;
    canalVenta?: string;
    ubicacion?: string;
    notas?: string;
    expenses: SaleExpenseItem[];
    remainingStock: number;
  } | null>(null);

  // Preselect product if passed
  useEffect(() => {
    if (preselectedProductId) {
      const prod = products.find((p) => p.id === preselectedProductId);
      if (prod) {
        selectProduct(prod);
      }
    }
  }, [preselectedProductId]);

  const activeProducts = products.filter((p) => !p.archivado);

  const selectProduct = (p: Product) => {
    setSelectedProduct(p);
    setQuantity(1);
    setUnitPrice(p.precioSugerido != null ? String(p.precioSugerido) : '');
    setExpenses([]);
    setIsProductSheetOpen(false);
    setSelectedLotIds(null);
    const active = batches.filter(
      (b) => b.productoId === p.id && b.cantidadDisponible > 0
    );
    if (active.length > 1) {
      const firstId = active.sort((a,b) => a.fecha === b.fecha ? a.id.localeCompare(b.id) : a.fecha.localeCompare(b.fecha))[0]?.id;
      setSelectedLotIds(firstId ? [firstId] : null);
      setAllocationModalOpen(true);
    }
  };

  const handleClearProduct = () => {
    setSelectedProduct(null);
    setQuantity(1);
    setUnitPrice('');
    setExpenses([]);
    setSelectedLotIds(null);
  };

  const availableStock = selectedProduct
    ? getProductTotalStock(selectedProduct.id, batches)
    : 0;

  // Quantity handlers
  const handleQuantityChange = (val: number | string) => {
    if (typeof val === 'string') {
      setQuantity(val);
    } else {
      let q = val;
      if (q < 1) q = 1;
      if (availableStock > 0 && q > availableStock) {
        q = availableStock;
      }
      setQuantity(q);
    }
  };

  // Add Expense
  const handleAddExpense = () => {
    setExpenses((prev) => [
      ...prev,
      { id: `se-${Date.now()}`, nombre: '', montoMXN: 0 },
    ]);
  };

  const handleUpdateExpense = (
    id: string,
    field: 'nombre' | 'montoMXN',
    value: any
  ) => {
    setExpenses((prev) =>
      prev.map((e) => (e.id === id ? { ...e, [field]: value } : e))
    );
  };

  const handleRemoveExpense = (id: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
  };

  // Crea un nuevo canal de venta desde el flujo de registro y lo selecciona
  const handleQuickAddChannel = () => {
    const trimmed = newChannelInput.trim();
    if (!trimmed) return;
    const existing = salesChannels.find((c) => c.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      setSelectedChannel(existing);
    } else {
      updateSettings({ salesChannels: [...salesChannels, trimmed] });
      setSelectedChannel(trimmed);
    }
    setNewChannelInput('');
    setIsAddingChannel(false);
  };

  // Detecta la ubicación actual con GPS de alta precisión y dirección exacta (zoom=18)
  const handleDetectLocation = () => {
    if (isDetectingLocation) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError('Tu navegador no soporta ubicación GPS.');
      return;
    }
    setIsDetectingLocation(true);
    setLocationError(null);
    setLocationAccuracyM(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        if (Number.isFinite(accuracy)) {
          setLocationAccuracyM(Math.round(accuracy));
        }
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1&accept-language=es`
          );
          if (res.ok) {
            const data = await res.json();
            const addr = data?.address || {};
            const calle = [addr.road, addr.house_number].filter(Boolean).join(' ');
            const colonia = addr.neighbourhood || addr.suburb || addr.quarter || addr.residential;
            const ciudad = addr.city || addr.town || addr.municipality || addr.village || addr.state;
            const parts = [calle, colonia, ciudad].filter(Boolean);
            // Evita duplicar si calle y colonia coinciden
            const uniqueParts = Array.from(new Set(parts));
            setUbicacion(uniqueParts.join(', ') || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);
          } else {
            setUbicacion(`${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);
          }
        } catch {
          setUbicacion(`${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);
        } finally {
          setIsDetectingLocation(false);
        }
      },
      (err) => {
        setIsDetectingLocation(false);
        if (err.code === 1) {
          setLocationError('Permiso de ubicación denegado. Puedes escribirla manualmente.');
        } else if (err.code === 3) {
          setLocationError('El GPS tardó demasiado. Intenta de nuevo o escríbela a mano.');
        } else {
          setLocationError('No se pudo obtener señal GPS. Puedes escribirla manualmente.');
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  // Live Calculations
  const numericQty = Math.max(1, parseInt(String(quantity)) || 1);
  const numericPrice = parseFloat(unitPrice) || 0;
  const totalRevenue = numericQty * numericPrice;

  const fifoCalc = selectedProduct
    ? calculateFifoAllocation(selectedProduct.id, numericQty, batches)
    : { cogsMXN: 0 };

  const customAllocation =
    selectedProduct && selectedLotIds && selectedLotIds.length > 0
      ? buildCustomAllocations()
      : null;
  const effectiveCostMXN =
    customAllocation && customAllocation.allocated === numericQty
      ? customAllocation.cogsMXN
      : fifoCalc.cogsMXN;

  const totalSaleExpenses = expenses.reduce((acc, e) => acc + (e.montoMXN || 0), 0);
  const totalCost = effectiveCostMXN + totalSaleExpenses;
  const profit = totalRevenue - totalCost;
  const marginPct = totalRevenue > 0 ? (profit / totalRevenue) * 100 : 0;

  function buildCustomAllocations() {
    if (!selectedLotIds || selectedLotIds.length === 0 || !selectedProduct) {
      return null;
    }
    const chosen = batches
      .filter(
        (b) =>
          b.productoId === selectedProduct.id &&
          selectedLotIds.includes(b.id) &&
          b.cantidadDisponible > 0
      )
      .sort((a, b) =>
        a.fecha === b.fecha
          ? a.id.localeCompare(b.id)
          : a.fecha.localeCompare(b.fecha)
      );
    let remaining = numericQty;
    const allocations: {
      loteId: string;
      cantidadTomada: number;
      costoUnitarioLoteSnapshotMXN: number;
    }[] = [];
    for (const b of chosen) {
      if (remaining <= 0) break;
      const take = Math.min(b.cantidadDisponible, remaining);
      allocations.push({
        loteId: b.id,
        cantidadTomada: take,
        costoUnitarioLoteSnapshotMXN: b.costoUnitarioRealMXN,
      });
      remaining -= take;
    }
    const allocated = allocations.reduce((a, x) => a + x.cantidadTomada, 0);
    const cogsMXN = allocations.reduce(
      (s, a) => s + a.cantidadTomada * a.costoUnitarioLoteSnapshotMXN,
      0
    );
    return { allocations, allocated, cogsMXN };
  };

  // Confirm Sale
  const handleConfirmSale = () => {
    if (!selectedProduct) return;
    if (numericQty <= 0) return;

    const custom = buildCustomAllocations();
    const canUseCustom = custom && custom.allocated === numericQty;
    const allocations = canUseCustom ? custom!.allocations : undefined;

    const res = addSale({
      productoId: selectedProduct.id,
      cantidad: numericQty,
      precioVentaUnitarioMXN: numericPrice,
      gastosDeVenta: expenses.filter((e) => e.montoMXN > 0),
      metodoAsignacion: allocations ? 'MANUAL' : 'FIFO',
      customAllocations: allocations,
      fecha: new Date().toISOString(),
      canalVenta: selectedChannel || undefined,
      ubicacion: ubicacion.trim() || undefined,
      notas: notes,
    });

    if (res.success && res.sale) {
      const remainingStock = availableStock - res.sale.cantidad;
      setLastCompletedSaleInfo({
        saleId: res.sale.id,
        fecha: res.sale.fecha,
        revenue: res.sale.ingresoTotalMXN,
        profit: res.sale.gananciaVentaMXN,
        costMXN: res.sale.costoUnidadesVendidasMXN,
        expensesTotalMXN: res.sale.gastosDeVentaTotalMXN,
        productName: selectedProduct.nombre,
        quantity: res.sale.cantidad,
        unitPrice: res.sale.precioVentaUnitarioMXN,
        marginPct: res.sale.margenPorcentaje,
        metodo: res.sale.metodoAsignacion,
        canalVenta: res.sale.canalVenta,
        ubicacion: res.sale.ubicacion,
        notas: res.sale.notas,
        expenses: expenses.filter((e) => e.montoMXN > 0),
        remainingStock: Math.max(0, remainingStock),
      });
      // Clear sale form inputs
      setSelectedProduct(null);
      setQuantity(1);
      setUnitPrice('');
      setSelectedChannel('');
      setUbicacion('');
      setLocationAccuracyM(null);
      setLocationError(null);
      setExpenses([]);
      setNotes('');
      setIsSuccessScreen(true);
      onSaleSuccess();
    }
  };

  const handleNewSale = () => {
    setIsSuccessScreen(false);
    setSelectedProduct(null);
    setQuantity(1);
    setUnitPrice('');
    setSelectedChannel('');
    setUbicacion('');
    setLocationError(null);
    setExpenses([]);
    setNotes('');
  };

  // Filter products in picker sheet (sorted by creation date, newest first)
  const filteredSheetProducts = [...activeProducts]
    .filter((p) => {
      const q = sheetSearch.toLowerCase();
      return (
        p.nombre.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      const timeA = new Date(a.createdAt || 0).getTime();
      const timeB = new Date(b.createdAt || 0).getTime();
      if (timeA !== timeB) return timeB - timeA;
      return (b.id || '').localeCompare(a.id || '');
    });

  if (isSuccessScreen && lastCompletedSaleInfo) {
    const info = lastCompletedSaleInfo;
    return (
      <TicketModal
        isOpen
        type="venta"
        title="¡Venta Registrada Con Éxito!"
        subtitle="Transacción guardada y margen real calculado"
        folio={info.saleId}
        fecha={info.fecha}
        lines={[
          { label: info.productName, text: `${info.quantity} und.` },
          { label: 'Precio unitario', amount: info.unitPrice },
          { label: `Costo mercancía (${info.metodo === 'MANUAL' ? 'lote seleccionado' : 'lote más antiguo'})`, amount: info.costMXN },
          ...(info.expensesTotalMXN > 0 ? [{ label: 'Gastos de venta', amount: info.expensesTotalMXN }] : []),
        ]}
        totalLabel="Ingreso Cobrado"
        totalAmount={info.revenue}
        meta={[
          {
            label: 'Ganancia',
            value: formatMoney(info.profit, displayCurrency, exchangeRate),
          },
          { label: 'Margen', value: `${info.marginPct.toFixed(1)}%` },
          { label: 'Stock restante', value: `${info.remainingStock} und.` },
          { label: 'Método', value: info.metodo === 'MANUAL' ? 'Lote seleccionado' : 'Lote más antiguo' },
          ...(info.canalVenta ? [{ label: 'Canal de venta', value: info.canalVenta }] : []),
          ...(info.ubicacion ? [{ label: 'Ubicación', value: info.ubicacion }] : []),
        ]}
        notas={info.notas}
        onSecondary={() => {
          setIsSuccessScreen(false);
          onGoToHistory();
        }}
        onPrimary={handleNewSale}
        onClose={() => {
          setIsSuccessScreen(false);
          setLastCompletedSaleInfo(null);
          onCloseVender?.();
        }}
      />
    );
  }

  const filteredSales = sales
    .filter((s) => {
      const prod = products.find((p) => p.id === s.productoId);
      const prodName = prod ? prod.nombre.toLowerCase() : '';
      const matchesSearch =
        s.id.toLowerCase().includes(salesSearch.toLowerCase()) ||
        prodName.includes(salesSearch.toLowerCase()) ||
        (s.canalVenta?.toLowerCase().includes(salesSearch.toLowerCase()) ?? false) ||
        (s.ubicacion?.toLowerCase().includes(salesSearch.toLowerCase()) ?? false);

      const matchesState =
        salesFilterState === 'todas' ? true : s.estado === salesFilterState;

      return matchesSearch && matchesState;
    })
    .sort((a, b) => {
      const timeA = new Date(a.createdAt || a.fecha || 0).getTime();
      const timeB = new Date(b.createdAt || b.fecha || 0).getTime();
      if (timeA !== timeB) return timeB - timeA;
      return (b.id || '').localeCompare(a.id || '');
    });

  const handleCancelSaleInTab = (saleId: string) => {
    const res = cancelSale(saleId);
    setCancelMessage(res.message);
    setCancellingSaleId(null);
    setTimeout(() => {
      setCancelMessage(null);
    }, 3000);
  };

  const handleDeleteSaleInTab = (saleId: string) => {
    if (
      !confirm(
        `¿Eliminar la venta ${saleId}? Se restaurará el stock de sus lotes y no se puede deshacer.`
      )
    ) {
      return;
    }
    const res = deleteSale(saleId);
    setCancelMessage(res.message);
    setTimeout(() => {
      setCancelMessage(null);
    }, 3000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div className="bg-surface-container-high border border-outline-variant w-full max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-4 py-3.5 border-b border-outline-variant flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/30 flex items-center justify-center text-primary shrink-0">
              <span className="material-symbols-outlined text-lg">point_of_sale</span>
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-headline font-bold text-on-surface truncate">
                Registrar Venta
              </h2>
              <p className="text-[10px] text-on-surface-variant truncate">
                Descuento FIFO, canal, ubicación y margen real
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onCloseVender?.()}
            className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0"
          >
            <span className="material-symbols-outlined text-base">close</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="px-4 py-3.5 space-y-4 overflow-y-auto overflow-x-hidden flex-1">
        {/* Top Tab Selector */}
        <div className="flex bg-surface-container border border-outline-variant rounded-xl p-1">
          <button
            onClick={() => setActiveTab('registrar')}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'registrar'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">add_shopping_cart</span>
            Registrar Venta
          </button>
          <button
            onClick={() => setActiveTab('historial')}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'historial'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">history</span>
            Historial de Ventas ({sales.length})
          </button>
        </div>

        {activeTab === 'registrar' ? (
          <form onSubmit={(e) => e.preventDefault()} className="space-y-6 pt-2">
          {/* STEP 1: PRODUCT SELECTION */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-headline font-bold text-on-surface">
                Producto
              </h3>
              <span className="text-[10px] font-bold text-primary px-2 py-0.5 bg-primary/10 rounded-full border border-primary/20">
                Paso 1
              </span>
            </div>

            {!selectedProduct ? (
              <div
                onClick={() => setIsProductSheetOpen(true)}
                className="w-full bg-surface-container border border-outline-variant rounded-xl p-3.5 flex items-center justify-between cursor-pointer hover:border-primary/50 transition-colors shadow-sm"
              >
                <div className="flex items-center gap-3 text-on-surface-variant">
                  <span className="material-symbols-outlined">search</span>
                  <span className="text-xs font-medium">Buscar producto...</span>
                </div>
                <span className="material-symbols-outlined text-on-surface-variant">
                  arrow_drop_down
                </span>
              </div>
            ) : (
              <div className="bg-surface-container border border-outline-variant rounded-xl p-4 flex items-center gap-3 shadow-sm">
                <div className="w-12 h-12 rounded-lg bg-surface flex-shrink-0 flex items-center justify-center border border-outline-variant overflow-hidden">
                  {selectedProduct.imagen ? (
                    <ImagenZoom src={selectedProduct.imagen} alt={selectedProduct.nombre} className="w-full h-full object-cover" imgClassName="w-full h-full object-cover" />
                  ) : (
                    <span className="material-symbols-outlined text-on-surface-variant">
                      inventory_2
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h4 className="text-on-surface font-bold text-xs truncate">
                    {selectedProduct.nombre}
                  </h4>
                  <p className="text-on-surface-variant text-[11px] truncate">
                    {selectedProduct.sku ? `SKU: ${selectedProduct.sku}` : 'Sin SKU'}
                  </p>
                </div>

                <div className="flex flex-col items-end">
                  <span className="text-[10px] text-on-surface-variant">Stock</span>
                  <span
                    className={`font-bold text-xs ${
                      availableStock === 0 ? 'text-error' : 'text-on-surface'
                    }`}
                  >
                    {availableStock} und.
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleClearProduct}
                  className="ml-2 w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              </div>
            )}
          </section>

          {/* STEP 2: SALE DETAILS */}
          <section
            className={`space-y-3 transition-opacity duration-300 ${
              !selectedProduct ? 'opacity-40 pointer-events-none' : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-headline font-bold text-on-surface">
                Detalles de Venta
              </h3>
              <span className="text-[10px] font-bold text-primary px-2 py-0.5 bg-primary/10 rounded-full border border-primary/20">
                Paso 2
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Quantity */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider">
                  Cantidad
                </label>
                <div className="flex items-center bg-surface-container border border-outline-variant rounded-xl overflow-hidden focus-within:border-primary transition-all">
                  <button
                    type="button"
                    onClick={() => handleQuantityChange(numericQty - 1)}
                    className="w-10 h-11 flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-variant transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      remove
                    </span>
                  </button>
                  <input
                    type="number"
                    min="1"
                    max={availableStock}
                    value={quantity}
                    onChange={(e) => handleQuantityChange(e.target.value)}
                    onBlur={() => {
                      let q = parseInt(String(quantity));
                      if (isNaN(q) || q < 1) q = 1;
                      if (availableStock > 0 && q > availableStock) q = availableStock;
                      setQuantity(q);
                    }}
                    className="w-full h-11 bg-transparent text-center text-on-surface font-bold text-sm focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleQuantityChange(numericQty + 1)}
                    className="w-10 h-11 flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-variant transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      add
                    </span>
                  </button>
                </div>
                {availableStock > 0 && numericQty >= availableStock && (
                  <p className="text-amber-500 text-[10px] font-bold">
                    Ajustado al stock máximo ({availableStock})
                  </p>
                )}
              </div>

              {/* Unit Price */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider">
                  Precio Unitario
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-on-surface-variant font-medium text-xs">
                    $
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    className="w-full h-11 bg-surface-container border border-outline-variant text-on-surface rounded-xl pl-7 pr-3 text-right font-bold text-sm focus:outline-none focus:border-primary transition-all"
                  />
                </div>
                {selectedProduct?.precioSugerido && (
                  <p className="text-tertiary text-[10px] text-right font-medium">
                    Sugerido:{' '}
                    {formatMoney(
                      selectedProduct.precioSugerido,
                      displayCurrency,
                      exchangeRate
                    )}
                  </p>
                )}
              </div>
            </div>

            {/* Canal de Venta */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider">
                  Canal de Venta (Opcional)
                </label>
                <button
                  type="button"
                  onClick={() => setIsAddingChannel((prev) => !prev)}
                  className="text-[11px] font-bold text-primary hover:underline flex items-center gap-0.5"
                >
                  <span className="material-symbols-outlined text-[14px]">
                    {isAddingChannel ? 'close' : 'add'}
                  </span>
                  {isAddingChannel ? 'Cancelar' : 'Nuevo canal'}
                </button>
              </div>

              {isAddingChannel && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    placeholder="Ej. WhatsApp, Instagram, Mercado Libre..."
                    value={newChannelInput}
                    onChange={(e) => setNewChannelInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleQuickAddChannel();
                      }
                    }}
                    className="flex-1 h-10 bg-surface-container border border-outline-variant text-on-surface rounded-xl px-3 text-xs font-medium focus:outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={handleQuickAddChannel}
                    className="px-3.5 h-10 bg-primary text-on-primary font-bold rounded-xl text-xs hover:opacity-95 active:scale-95 transition-all"
                  >
                    Agregar
                  </button>
                </div>
              )}

              {salesChannels.length === 0 ? (
                !isAddingChannel && (
                  <button
                    type="button"
                    onClick={() => setIsAddingChannel(true)}
                    className="w-full py-2.5 px-3 border border-dashed border-outline-variant rounded-xl text-xs text-on-surface-variant hover:border-primary/60 hover:text-on-surface transition-colors flex items-center justify-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[16px] text-primary">
                      campaign
                    </span>
                    Agregar tu primer canal (WhatsApp, Instagram, Tienda...)
                  </button>
                )
              ) : (
                <div className="flex flex-wrap gap-2">
                  {salesChannels.map((canal) => {
                    const isSelected = selectedChannel === canal;
                    return (
                      <button
                        key={canal}
                        type="button"
                        onClick={() => setSelectedChannel(isSelected ? '' : canal)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-primary text-on-primary border-primary shadow-sm'
                            : 'bg-surface-container text-on-surface-variant border-outline-variant hover:border-primary/50 hover:text-on-surface'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[14px]">
                          {isSelected ? 'check_circle' : 'campaign'}
                        </span>
                        {canal}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Ubicación de la venta (GPS alta precisión o recientes 1-toque) */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider">
                  Ubicación (Opcional)
                </label>
                {locationAccuracyM !== null && (
                  <span
                    className={`text-[10px] font-bold ${
                      locationAccuracyM <= 60 ? 'text-tertiary' : 'text-amber-400'
                    }`}
                  >
                    Precisión GPS ±{locationAccuracyM}m
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[16px]">
                    location_on
                  </span>
                  <input
                    type="text"
                    maxLength={100}
                    placeholder="Ej. Local, Centro, Envío a domicilio..."
                    value={ubicacion}
                    onChange={(e) => {
                      setUbicacion(e.target.value);
                      setLocationAccuracyM(null);
                      if (locationError) setLocationError(null);
                    }}
                    className="w-full h-10 bg-surface-container border border-outline-variant text-on-surface rounded-xl pl-8 pr-3 text-xs focus:outline-none focus:border-primary"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={isDetectingLocation}
                  title="Detectar ubicación exacta por GPS"
                  className="shrink-0 px-3 h-10 bg-primary/15 border border-primary/35 text-primary hover:bg-primary/25 font-bold rounded-xl text-xs flex items-center gap-1 transition-all active:scale-95 disabled:opacity-50"
                >
                  {isDetectingLocation ? (
                    <span className="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <span className="material-symbols-outlined text-[16px]">my_location</span>
                  )}
                  <span>{isDetectingLocation ? 'GPS...' : 'Detectar'}</span>
                </button>
              </div>

              {recentLocations.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {recentLocations.map((loc) => {
                    const active = ubicacion === loc;
                    return (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => {
                          setUbicacion(active ? '' : loc);
                          setLocationAccuracyM(null);
                        }}
                        className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold transition-all max-w-[180px] truncate ${
                          active
                            ? 'bg-primary text-on-primary border-primary'
                            : 'bg-surface-container text-on-surface-variant border-outline-variant hover:border-primary/50 hover:text-on-surface'
                        }`}
                      >
                        {loc}
                      </button>
                    );
                  })}
                </div>
              )}

              {locationError && (
                <p className="text-[10px] text-amber-400 font-medium">{locationError}</p>
              )}
            </div>
          </section>

          {/* LOT SELECTOR SUMMARY */}
          {selectedProduct && productBatches.length > 1 && (
            <button
              type="button"
              onClick={() => setAllocationModalOpen(true)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-dashed border-outline-variant text-xs text-on-surface-variant hover:border-primary/60 hover:text-on-surface transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px]">layers</span>
                Lote(s) seleccionados:{' '}
                <span className="font-bold text-on-surface">
                  {selectedLotIds ? selectedLotIds.join(', ') : 'Lote más antiguo (auto)'}
                </span>
              </span>
              <span className="text-primary font-bold">Cambiar</span>
            </button>
          )}

          {/* STEP 3: SALE EXPENSES */}
          <section
            className={`space-y-3 transition-opacity duration-300 ${
              !selectedProduct ? 'opacity-40 pointer-events-none' : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <h3 className="text-sm font-headline font-bold text-on-surface">
                  Gastos de Venta
                </h3>
                <span className="text-[10px] text-on-surface-variant">
                  Envío cliente, comisión pasarela, empaque
                </span>
              </div>
              <button
                type="button"
                onClick={handleAddExpense}
                className="flex items-center gap-1 text-xs font-bold text-primary hover:underline"
              >
                <span className="material-symbols-outlined text-[16px]">add</span>
                Añadir
              </button>
            </div>

            {expenses.length === 0 ? (
              <div className="py-4 border border-dashed border-outline-variant rounded-xl flex flex-col items-center justify-center gap-1 text-on-surface-variant">
                <span className="material-symbols-outlined text-outline text-xl">
                  receipt_long
                </span>
                <span className="text-xs">Sin gastos adicionales de venta</span>
              </div>
            ) : (
              <div className="space-y-2">
                {expenses.map((exp) => (
                  <div key={exp.id} className="flex gap-2 items-center">
                    <input
                      type="text"
                      placeholder="Concepto (ej. Envío)"
                      value={exp.nombre}
                      onChange={(e) =>
                        handleUpdateExpense(exp.id, 'nombre', e.target.value)
                      }
                      className="flex-1 h-10 bg-surface-container border border-outline-variant text-on-surface rounded-lg px-3 text-xs focus:outline-none focus:border-primary"
                    />
                    <div className="relative w-28">
                      <span className="absolute left-2.5 top-2.5 text-on-surface-variant text-xs">
                        $
                      </span>
                      <input
                        type="number"
                        placeholder="0.00"
                        value={exp.montoMXN || ''}
                        onChange={(e) =>
                          handleUpdateExpense(
                            exp.id,
                            'montoMXN',
                            parseFloat(e.target.value) || 0
                          )
                        }
                        className="w-full h-10 bg-surface-container border border-outline-variant text-on-surface rounded-lg pl-6 pr-2 text-xs text-right font-bold focus:outline-none focus:border-primary"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveExpense(exp.id)}
                      className="w-8 h-10 flex items-center justify-center text-on-surface-variant hover:text-error transition-colors"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        delete
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Optional Note */}
          {selectedProduct && (
            <div className="space-y-1">
              <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider">
                Notas (Opcional)
              </label>
              <input
                type="text"
                placeholder="Ej. Entregado en punto medio, transferencia..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full h-10 bg-surface-container border border-outline-variant text-on-surface rounded-lg px-3 text-xs focus:outline-none focus:border-primary"
              />
            </div>
          )}
      </form>
      ) : (
        /* HISTORIAL DE VENTAS TAB */
        <div className="space-y-4 pt-2">
          {cancelMessage && (
            <div className="bg-primary/20 text-primary border border-primary/30 p-3 rounded-xl text-xs font-bold flex items-center justify-between">
              <span>{cancelMessage}</span>
              <button onClick={() => setCancelMessage(null)}>
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            </div>
          )}

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
                search
              </span>
              <input
                type="text"
                value={salesSearch}
                onChange={(e) => setSalesSearch(e.target.value)}
                placeholder="Buscar venta o producto..."
                className="w-full h-10 bg-surface-container text-on-surface text-xs rounded-xl pl-9 pr-3 outline-none border border-outline-variant focus:border-primary"
              />
            </div>

            <div className="flex gap-1 bg-surface-container border border-outline-variant p-1 rounded-xl">
              <button
                onClick={() => setSalesFilterState('todas')}
                className={`px-3 py-1 text-[11px] font-bold rounded-lg transition-all ${
                  salesFilterState === 'todas'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant'
                }`}
              >
                Todas
              </button>
              <button
                onClick={() => setSalesFilterState('confirmada')}
                className={`px-3 py-1 text-[11px] font-bold rounded-lg transition-all ${
                  salesFilterState === 'confirmada'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-on-surface-variant'
                }`}
              >
                Confirmadas
              </button>
              <button
                onClick={() => setSalesFilterState('cancelada')}
                className={`px-3 py-1 text-[11px] font-bold rounded-lg transition-all ${
                  salesFilterState === 'cancelada'
                    ? 'bg-error text-on-error'
                    : 'text-on-surface-variant'
                }`}
              >
                Canceladas
              </button>
            </div>
          </div>

          {/* Sales List */}
          {filteredSales.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center text-center bg-surface-container border border-outline-variant/50 rounded-xl p-6">
              <span className="material-symbols-outlined text-4xl text-on-surface-variant mb-2">
                history
              </span>
              <p className="text-sm font-bold text-on-surface">No hay ventas registradas</p>
              <p className="text-xs text-on-surface-variant mt-1">
                Las ventas que realices aparecerán aquí en orden cronológico.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSales.map((sale) => {
                const product = products.find((p) => p.id === sale.productoId);
                const isCancelled = sale.estado === 'cancelada';

                return (
                  <div
                    key={sale.id}
                    className={`bg-surface-container border rounded-xl p-3.5 space-y-2 transition-all ${
                      isCancelled
                        ? 'border-error/30 opacity-70 bg-error/5'
                        : 'border-outline-variant hover:border-primary/50'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-3">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-lg bg-surface flex-shrink-0 flex items-center justify-center overflow-hidden border border-outline-variant shadow-sm">
                          {product?.imagen ? (
                            <ImagenZoom src={product.imagen} alt={product.nombre} className="w-full h-full object-cover" imgClassName="w-full h-full object-cover" />
                          ) : (
                            <span className="material-symbols-outlined text-on-surface-variant text-[18px]">
                              inventory_2
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[10px] text-on-surface-variant font-bold">
                              {sale.id}
                            </span>
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${
                                isCancelled
                                  ? 'bg-error/20 text-error'
                                  : 'bg-emerald-500/20 text-emerald-400'
                              }`}
                            >
                              {isCancelled ? 'Cancelada' : 'Confirmada'}
                            </span>
                            {sale.canalVenta && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-primary/15 text-primary border border-primary/25">
                                {sale.canalVenta}
                              </span>
                            )}
                            {sale.ubicacion && (
                              <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-surface-container-high text-on-surface-variant border border-outline-variant inline-flex items-center gap-0.5 max-w-[140px] truncate">
                                <span className="material-symbols-outlined text-[11px] shrink-0">
                                  location_on
                                </span>
                                <span className="truncate">{sale.ubicacion}</span>
                              </span>
                            )}
                          </div>
                          <h4 className="font-bold text-on-surface text-xs mt-0.5 truncate">
                            {product ? product.nombre : 'Producto no encontrado'}
                          </h4>
                          <p className="text-[10px] text-on-surface-variant truncate">
                            {sale.fechaISO ? new Date(sale.fechaISO).toLocaleString() : sale.fecha}
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-sm font-headline font-bold text-on-surface">
                          {formatMoney(
                            sale.ingresoTotalMXN,
                            displayCurrency,
                            exchangeRate
                          )}
                        </div>
                        <div className="text-[10px] text-tertiary font-bold mt-0.5">
                          Ganancia:{' '}
                          {formatMoney(
                            sale.gananciaVentaMXN ?? 0,
                            displayCurrency,
                            exchangeRate
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-between items-center bg-surface-container-lowest rounded-lg p-2 text-[10px] text-on-surface-variant border border-outline-variant/20">
                      <span>
                        Cantidad: <strong className="text-on-surface">{(sale.cantidad ?? 0)} u.</strong> @{' '}
                        {formatMoney(sale.precioVentaUnitarioMXN ?? 0, displayCurrency, exchangeRate)}
                      </span>
                      <span>
                        Margen:{' '}
                        <strong className={(sale.margenPorcentaje ?? 0) >= 0 ? 'text-tertiary' : 'text-error'}>
                          {(sale.margenPorcentaje ?? 0).toFixed(1)}%
                        </strong>
                      </span>
                    </div>

                    {sale.notas && (
                      <p className="text-[10px] text-on-surface-variant italic bg-surface-container-lowest/50 p-1.5 rounded border border-outline-variant/10">
                        "{sale.notas}"
                      </p>
                    )}

                    <div className="pt-2 border-t border-outline-variant/20 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 bg-surface-container-high border border-outline-variant/60 rounded-lg px-2 py-1 text-[10px]">
                        <span className="material-symbols-outlined text-[14px] text-primary">edit_calendar</span>
                        <span className="font-bold text-on-surface-variant">Fecha:</span>
                        <input
                          type="date"
                          value={getLocalDateKey(sale.fecha)}
                          onChange={(e) => {
                            if (e.target.value) {
                              updateSaleDate(sale.id, e.target.value);
                            }
                          }}
                          className="bg-transparent font-bold text-primary focus:outline-none cursor-pointer text-[10px]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEdit && onEdit('venta', sale)}
                          title="Editar venta"
                          className="px-2.5 py-1 bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 font-bold text-[10px] rounded-lg transition-all flex items-center gap-1 shrink-0"
                        >
                          <span className="material-symbols-outlined text-[14px]">edit</span>
                          Editar
                        </button>

                        {!isCancelled && (
                          <button
                            onClick={() => setCancellingSaleId(sale.id)}
                            className="px-2.5 py-1 bg-error/10 border border-error/30 text-error hover:bg-error/20 font-bold text-[10px] rounded-lg transition-all flex items-center gap-1 shrink-0"
                          >
                            <span className="material-symbols-outlined text-[14px]">cancel</span>
                            Anular Venta y Devolver Stock
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDeleteSaleInTab(sale.id)}
                          title="Eliminar venta"
                          className="px-2.5 py-1 bg-error/10 border border-error/40 text-error hover:bg-error/20 font-bold text-[10px] rounded-lg transition-all flex items-center gap-1 shrink-0"
                        >
                          <span className="material-symbols-outlined text-[14px]">delete</span>
                          Eliminar
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
        </div>

        {/* Footer fijo del modal con resumen y botón Confirmar Venta */}
        {activeTab === 'registrar' && selectedProduct && (
          <div className="px-4 py-3 border-t border-outline-variant bg-surface-container space-y-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div>
                <span className="block text-[9px] text-on-surface-variant uppercase font-bold tracking-wider">
                  Ingreso Total
                </span>
                <span className="text-base font-headline font-extrabold text-on-surface tabular-nums">
                  {formatMoney(totalRevenue, displayCurrency, exchangeRate)}
                </span>
              </div>

              <div className="text-center">
                <span className="block text-[9px] text-on-surface-variant uppercase font-bold tracking-wider">
                  Costo + Gastos
                </span>
                <span className="text-xs font-bold text-on-surface-variant tabular-nums">
                  -{formatMoney(totalCost, displayCurrency, exchangeRate)}
                </span>
              </div>

              <div className="text-right">
                <span className="block text-[9px] text-on-surface-variant uppercase font-bold tracking-wider">
                  Ganancia ({marginPct.toFixed(0)}%)
                </span>
                <span
                  className={`text-sm font-headline font-extrabold tabular-nums ${
                    profit >= 0 ? 'text-tertiary' : 'text-error'
                  }`}
                >
                  {profit >= 0 ? '+' : ''}
                  {formatMoney(profit, displayCurrency, exchangeRate)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleConfirmSale}
              disabled={numericQty <= 0 || availableStock === 0}
              className="w-full py-3 bg-primary text-on-primary font-bold text-xs rounded-xl shadow-lg shadow-primary/20 hover:opacity-95 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:pointer-events-none"
            >
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
              Confirmar Venta
            </button>
          </div>
        )}
      </div>

      {/* PRODUCT SELECTOR SHEET MODAL */}
      {isProductSheetOpen && (
        <>
          <div
            onClick={() => setIsProductSheetOpen(false)}
            className="fixed inset-0 bg-background/80 backdrop-blur-sm z-[60]"
          ></div>
          <div className="fixed bottom-0 left-0 w-full h-[75vh] sm:max-w-2xl sm:left-1/2 sm:-translate-x-1/2 bg-surface-container-high rounded-t-2xl z-[70] flex flex-col border-t border-outline-variant shadow-2xl animate-fade-in">
            <div className="flex justify-center p-3">
              <div className="w-12 h-1.5 bg-outline rounded-full"></div>
            </div>

            <div className="px-4 pb-3 border-b border-outline-variant flex items-center gap-2">
              <div className="relative flex-1">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
                  search
                </span>
                <input
                  type="text"
                  autoFocus
                  value={sheetSearch}
                  onChange={(e) => setSheetSearch(e.target.value)}
                  placeholder="Buscar por nombre o SKU..."
                  className="w-full bg-surface-container border border-outline-variant text-on-surface text-xs rounded-xl py-2.5 pl-9 pr-3 focus:outline-none focus:border-primary"
                />
              </div>
              <button
                onClick={() => setIsProductSheetOpen(false)}
                className="text-xs font-bold text-on-surface-variant hover:text-on-surface"
              >
                Cancelar
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {filteredSheetProducts.length === 0 ? (
                <div className="text-center py-10 px-4 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center mx-auto text-on-surface-variant">
                    <span className="material-symbols-outlined text-2xl">search_off</span>
                  </div>
                  <p className="text-on-surface-variant text-xs">
                    No se encontraron productos en el catálogo.
                  </p>
                  {onOpenNuevoProducto && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsProductSheetOpen(false);
                        onOpenNuevoProducto();
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-500 text-slate-950 font-extrabold text-xs rounded-xl shadow-md hover:bg-emerald-400 active:scale-95 transition-all"
                    >
                      <span className="material-symbols-outlined text-base">add</span>
                      + Agregar Nuevo Producto
                    </button>
                  )}
                </div>
              ) : (
                filteredSheetProducts.map((p) => {
                  const stock = getProductTotalStock(p.id, batches);
                  const isOutOfStock = stock === 0;

                  return (
                    <div
                      key={p.id}
                      onClick={() => {
                        if (!isOutOfStock) selectProduct(p);
                      }}
                      className={`flex items-center gap-3 p-3 rounded-xl border border-outline-variant/30 transition-all ${
                        isOutOfStock
                          ? 'opacity-40 grayscale pointer-events-none'
                          : 'hover:bg-surface-container hover:border-primary/50 cursor-pointer'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-lg bg-surface flex-shrink-0 flex items-center justify-center overflow-hidden border border-outline-variant">
                        {p.imagen ? (
                          <ImagenZoom src={p.imagen} alt={p.nombre} className="w-full h-full object-cover" imgClassName="w-full h-full object-cover" />
                        ) : (
                          <span className="material-symbols-outlined text-on-surface-variant text-[20px]">
                            inventory_2
                          </span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="text-on-surface font-bold text-xs truncate">
                          {p.nombre}
                        </div>
                        <div className="text-on-surface-variant text-[11px] truncate">
                          {p.sku || 'Sin SKU'}
                        </div>
                      </div>

                      <div className="text-right">
                        <div
                          className={`text-xs font-bold ${
                            isOutOfStock ? 'text-error' : 'text-on-surface'
                          }`}
                        >
                          {stock} u.
                        </div>
                        {p.precioSugerido && (
                          <div className="text-[10px] text-tertiary font-medium">
                            Sug:{' '}
                            {formatMoney(
                              p.precioSugerido,
                              displayCurrency,
                              exchangeRate
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}

      {/* BATCH / LOTE SELECTION SHEET MODAL */}
      {allocationModalOpen && productBatches.length > 0 && (
        <>
          <div
            onClick={() => setAllocationModalOpen(false)}
            className="fixed inset-0 bg-background/80 backdrop-blur-sm z-[60]"
          ></div>
          <div className="fixed bottom-0 left-0 w-full h-[60vh] sm:max-w-2xl sm:left-1/2 sm:-translate-x-1/2 bg-surface-container-high rounded-t-2xl z-[70] flex flex-col border-t border-outline-variant shadow-2xl animate-fade-in">
            <div className="flex justify-center p-3">
              <div className="w-12 h-1.5 bg-outline rounded-full"></div>
            </div>

            <div className="px-4 pb-3 border-b border-outline-variant">
              <h3 className="text-sm font-headline font-bold text-on-surface">
                Selecciona el lote a usar
              </h3>
              <p className="text-[11px] text-on-surface-variant mt-0.5">
                Por defecto viene seleccionado el lote más viejo. Puedes elegir uno o varios.
              </p>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {productBatches.map((b) => {
                const checked = selectedLotIds?.includes(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setSelectedLotIds((prev) => {
                        const list = prev || [];
                        return list.includes(b.id)
                          ? list.filter((id) => id !== b.id)
                          : [...list, b.id];
                      });
                    }}
                    className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border transition-all text-left ${
                      checked
                        ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                        : 'border-outline-variant/30 hover:bg-surface-container'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`w-5 h-5 rounded-md border flex items-center justify-center ${checked ? 'bg-primary border-primary text-on-primary' : 'border-outline-variant'}`}>
                        {checked && (
                          <span className="material-symbols-outlined text-[14px]">
                            check
                          </span>
                        )}
                      </span>
                      <div>
                        <div className="text-on-surface font-bold text-xs font-mono">
                          Lote {b.id}
                        </div>
                        <div className="text-on-surface-variant text-[10px]">
                          {b.fecha ? new Date(b.fecha).toLocaleDateString('es-MX') : ''} · {b.cantidadDisponible} u. disp.
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-on-surface text-xs font-bold">
                        {formatMoney(b.costoUnitarioRealMXN || 0, displayCurrency, exchangeRate)}
                      </div>
                      <div className="text-[10px] text-on-surface-variant">c/u</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="p-4 border-t border-outline-variant flex gap-2">
              <button
                onClick={() => setAllocationModalOpen(false)}
                className="flex-1 py-2.5 bg-primary text-on-primary font-bold text-xs rounded-xl shadow-sm"
              >
                Confirmar selección
              </button>
              <button
                onClick={() => {
                  setSelectedLotIds(null);
                  setAllocationModalOpen(false);
                }}
                className="flex-1 py-2.5 bg-surface-container border border-outline-variant text-on-surface font-bold text-xs rounded-xl"
              >
                Usar lote antiguo automático
              </button>
            </div>
          </div>
        </>
      )}

      {/* CONFIRMATION MODAL FOR CANCEL SALE IN VENDER VIEW */}
      {cancellingSaleId && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-surface-container-high border border-error/40 w-full max-w-sm rounded-2xl p-5 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-error/10 border border-error/30 text-error flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-2xl">warning</span>
            </div>

            <div>
              <h3 className="text-sm font-headline font-bold text-on-surface">
                ¿Confirmar Anulación de Venta?
              </h3>
              <p className="text-xs text-on-surface-variant mt-1.5 leading-relaxed">
                Esta acción anulará la venta <strong className="text-on-surface font-mono">{cancellingSaleId}</strong>, repondrá las unidades correspondientes al inventario y recalculará tus ganancias.
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                onClick={() => handleCancelSaleInTab(cancellingSaleId)}
                className="w-full py-2.5 bg-error text-on-error font-bold text-xs rounded-xl hover:bg-error/90 transition-all shadow-md shadow-error/20"
              >
                Sí, Anular Venta y Reponer Stock
              </button>
              <button
                onClick={() => setCancellingSaleId(null)}
                className="w-full py-2.5 bg-surface-container border border-outline-variant text-on-surface font-bold text-xs rounded-xl hover:bg-surface-container-high transition-all"
              >
                Cancelar / Mantener Venta
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
