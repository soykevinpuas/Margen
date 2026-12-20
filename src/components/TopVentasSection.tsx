import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import type {
  Category,
  Currency,
  MetricColors,
  Product,
  PurchaseBatch,
  Sale,
} from '../types';
import {
  formatMoney,
  formatMoneyCompact,
  getProductBadges,
  getProductTotalStock,
} from '../utils/calculations';
import { resolveMetricColors } from '../lib/theme';
import { ImagenZoom } from './ImagenZoom';

export type TopFilterMode = 'ganancias' | 'liquidez' | 'volumen' | 'peores';

interface TopVentasSectionProps {
  products: Product[];
  batches: PurchaseBatch[];
  sales: Sale[];
  categories: Category[];
  displayCurrency: Currency;
  exchangeRate: number;
  metricColors?: Partial<MetricColors>;
  onSelectProduct: (productId: string) => void;
}

interface RankedProductItem {
  product: Product;
  qtySold: number;
  revenueMXN: number;
  profitMXN: number;
  costMXN: number;
  marginPct: number;
  stockActual: number;
  capitalParadoMXN: number;
}

const FILTER_OPTIONS: {
  id: TopFilterMode;
  label: string;
  icon: string;
  subtitle: string;
}[] = [
  { id: 'ganancias', label: 'Ganancias', icon: 'trending_up', subtitle: 'Mayor utilidad neta' },
  { id: 'liquidez', label: 'Liquidez', icon: 'payments', subtitle: 'Mayor ingreso bruto' },
  { id: 'volumen', label: 'Volumen', icon: 'inventory_2', subtitle: 'Más unidades vendidas' },
  { id: 'peores', label: 'Peores', icon: 'trending_down', subtitle: 'Sin ventas o margen bajo' },
];

const TOP_LIMIT = 6;

export const TopVentasSection: React.FC<TopVentasSectionProps> = ({
  products,
  batches,
  sales,
  categories,
  displayCurrency,
  exchangeRate,
  metricColors,
  onSelectProduct,
}) => {
  const colors = resolveMetricColors(metricColors);
  const [filter, setFilter] = useState<TopFilterMode>('ganancias');
  const [viewMode, setViewMode] = useState<'grafica' | 'lista'>('grafica');

  const fmt = (mxn: number) => formatMoney(mxn, displayCurrency, exchangeRate);
  const fmtCompact = (mxn: number) => formatMoneyCompact(mxn, displayCurrency, exchangeRate);

  // Calcula métricas completas por producto (ventas confirmadas + capital en inventario)
  const allItems = useMemo<RankedProductItem[]>(() => {
    const confirmed = sales.filter((s) => s.estado === 'confirmada');
    const statsMap = new Map<
      string,
      { qty: number; revenueMXN: number; profitMXN: number; costMXN: number }
    >();

    for (const s of confirmed) {
      const prev = statsMap.get(s.productoId) ?? {
        qty: 0,
        revenueMXN: 0,
        profitMXN: 0,
        costMXN: 0,
      };
      statsMap.set(s.productoId, {
        qty: prev.qty + (s.cantidad || 0),
        revenueMXN: prev.revenueMXN + (s.ingresoTotalMXN || 0),
        profitMXN: prev.profitMXN + (s.gananciaVentaMXN || 0),
        costMXN: prev.costMXN + (s.costoUnidadesVendidasMXN || 0) + (s.gastosDeVentaTotalMXN || 0),
      });
    }

    return products
      .filter((p) => !p.archivado)
      .map((p) => {
        const st = statsMap.get(p.id) ?? { qty: 0, revenueMXN: 0, profitMXN: 0, costMXN: 0 };
        const stockActual = getProductTotalStock(p.id, batches);
        const capitalParadoMXN = batches
          .filter((b) => b.productoId === p.id && b.cantidadDisponible > 0)
          .reduce((acc, b) => acc + b.cantidadDisponible * b.costoUnitarioRealMXN, 0);
        const marginPct = st.revenueMXN > 0 ? (st.profitMXN / st.revenueMXN) * 100 : 0;

        return {
          product: p,
          qtySold: st.qty,
          revenueMXN: st.revenueMXN,
          profitMXN: st.profitMXN,
          costMXN: st.costMXN,
          marginPct,
          stockActual,
          capitalParadoMXN,
        };
      });
  }, [products, batches, sales]);

  // Ordenamiento y filtrado según el criterio activo
  const ranked = useMemo<RankedProductItem[]>(() => {
    if (filter === 'peores') {
      // Prioridad: 1) Sin ventas pero con stock/capital parado, 2) Vendidos con peor margen/ganancia
      const withActivityOrStock = allItems.filter(
        (i) => i.qtySold > 0 || i.stockActual > 0
      );
      return [...withActivityOrStock]
        .sort((a, b) => {
          const aZeroWithStock = a.qtySold === 0 && a.stockActual > 0 ? 1 : 0;
          const bZeroWithStock = b.qtySold === 0 && b.stockActual > 0 ? 1 : 0;
          if (aZeroWithStock !== bZeroWithStock) return bZeroWithStock - aZeroWithStock;
          if (aZeroWithStock === 1) return b.capitalParadoMXN - a.capitalParadoMXN;
          if (a.marginPct !== b.marginPct) return a.marginPct - b.marginPct;
          return a.profitMXN - b.profitMXN;
        })
        .slice(0, TOP_LIMIT);
    }

    const soldOnly = allItems.filter((i) => i.qtySold > 0);
    return [...soldOnly]
      .sort((a, b) => {
        if (filter === 'ganancias') return b.profitMXN - a.profitMXN || b.revenueMXN - a.revenueMXN;
        if (filter === 'liquidez') return b.revenueMXN - a.revenueMXN || b.profitMXN - a.profitMXN;
        return b.qtySold - a.qtySold || b.revenueMXN - a.revenueMXN;
      })
      .slice(0, TOP_LIMIT);
  }, [allItems, filter]);

  const activeFilterMeta = FILTER_OPTIONS.find((f) => f.id === filter)!;

  // Valor numérico protagonista según el filtro activo
  const getPrimaryMetric = (item: RankedProductItem): number => {
    if (filter === 'ganancias') return Math.max(0, item.profitMXN);
    if (filter === 'liquidez') return item.revenueMXN;
    if (filter === 'volumen') return item.qtySold;
    // En "peores": si está parado usamos su capital inmovilizado, si se vendió usamos el costo/alerta
    return item.qtySold === 0 ? item.capitalParadoMXN : Math.max(1, 100 - Math.max(0, item.marginPct));
  };

  const maxMetric = Math.max(...ranked.map(getPrimaryMetric), 1);
  const sumRevenue = ranked.reduce((acc, i) => acc + i.revenueMXN, 0);
  const sumProfit = ranked.reduce((acc, i) => acc + i.profitMXN, 0);
  const sumQty = ranked.reduce((acc, i) => acc + i.qtySold, 0);
  const sumCapitalParado = ranked
    .filter((i) => i.qtySold === 0)
    .reduce((acc, i) => acc + i.capitalParadoMXN, 0);

  const hero = ranked[0] ?? null;

  const accentForFilter =
    filter === 'ganancias'
      ? colors.ganancia
      : filter === 'liquidez'
      ? colors.ingreso
      : filter === 'volumen'
      ? 'var(--color-primary)'
      : colors.gasto;

  return (
    <section className="flex flex-col gap-3">
      {/* Encabezado + Toggle Gráfica/Lista */}
      <div className="flex justify-between items-center gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="material-symbols-outlined text-[17px]"
            style={{ color: accentForFilter, fontVariationSettings: "'FILL' 1" }}
          >
            {filter === 'peores' ? 'warning' : 'local_fire_department'}
          </span>
          <div className="min-w-0">
            <h2 className="text-xs font-headline font-bold text-on-surface uppercase tracking-wider leading-tight">
              Top Ventas
            </h2>
            <p className="text-[10px] text-on-surface-variant truncate">
              {activeFilterMeta.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center bg-surface-container border border-outline-variant rounded-lg p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('grafica')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold transition-all ${
              viewMode === 'grafica'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[14px]">bar_chart</span>
            Gráfica
          </button>
          <button
            type="button"
            onClick={() => setViewMode('lista')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold transition-all ${
              viewMode === 'lista'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[14px]">view_list</span>
            Lista
          </button>
        </div>
      </div>

      {/* 4 Filtros: Más Ganancias, Más Liquidez, Más Volumen, Peores */}
      <div className="grid grid-cols-4 gap-1.5">
        {FILTER_OPTIONS.map((opt) => {
          const isActive = filter === opt.id;
          const isWorst = opt.id === 'peores';
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`py-2 px-1.5 rounded-xl border text-[10px] font-bold flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 ${
                isActive
                  ? isWorst
                    ? 'bg-error/15 border-error/50 text-error shadow-sm'
                    : 'bg-primary text-on-primary border-primary shadow-sm'
                  : 'bg-surface-container border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-outline'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">{opt.icon}</span>
              <span className="truncate max-w-full">{opt.label}</span>
            </button>
          );
        })}
      </div>

      {ranked.length === 0 ? (
        <div className="bg-surface-container border border-outline-variant rounded-xl p-5 text-center text-xs text-on-surface-variant">
          {filter === 'peores'
            ? 'No hay productos con stock parado o ventas para analizar todavía.'
            : 'Aún no se han registrado ventas confirmadas.'}
        </div>
      ) : viewMode === 'grafica' ? (
        <div className="bg-surface-container rounded-2xl border border-outline-variant p-3.5 space-y-3.5 shadow-sm">
          {/* Tarjeta destacada #1 (Líder o Mayor Alerta) */}
          {hero && (
            <button
              type="button"
              onClick={() => onSelectProduct(hero.product.id)}
              className="w-full text-left rounded-xl p-3 border relative overflow-hidden transition-all hover:brightness-105 active:scale-[0.99]"
              style={{
                borderColor:
                  filter === 'peores' ? `${colors.gasto}55` : `${colors.ganancia}45`,
                background:
                  filter === 'peores'
                    ? `linear-gradient(135deg, ${colors.gasto}18 0%, transparent 70%)`
                    : `linear-gradient(135deg, ${colors.ganancia}18 0%, ${colors.ingreso}10 65%, transparent 100%)`,
              }}
            >
              <div className="flex items-center gap-3">
                <div className="relative w-12 h-12 shrink-0 rounded-xl overflow-hidden bg-surface-container-lowest border border-outline-variant flex items-center justify-center">
                  {hero.product.imagen ? (
                    <img
                      src={hero.product.imagen}
                      alt={hero.product.nombre}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="material-symbols-outlined text-on-surface-variant text-xl">
                      inventory_2
                    </span>
                  )}
                  <span
                    className="absolute -top-1 -left-1 px-1.5 py-0.5 text-[9px] font-black rounded-br-lg text-white"
                    style={{
                      backgroundColor: filter === 'peores' ? colors.gasto : colors.ganancia,
                    }}
                  >
                    #1
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="text-[9px] font-extrabold uppercase tracking-wider"
                      style={{ color: accentForFilter }}
                    >
                      {filter === 'ganancias'
                        ? 'Líder en ganancia neta'
                        : filter === 'liquidez'
                        ? 'Mayor generador de efectivo'
                        : filter === 'volumen'
                        ? 'Más vendido en piezas'
                        : hero.qtySold === 0
                        ? 'Mayor capital detenido'
                        : 'Margen más bajo'}
                    </span>
                  </div>
                  <h3 className="text-xs sm:text-sm font-headline font-extrabold text-on-surface truncate mt-0.5">
                    {hero.product.nombre}
                  </h3>
                  <div className="flex items-center gap-2 mt-1 text-[10px] text-on-surface-variant">
                    <span>{hero.qtySold} u. vendidas</span>
                    <span>·</span>
                    <span>Stock: {hero.stockActual}</span>
                    {hero.qtySold > 0 && (
                      <>
                        <span>·</span>
                        <span
                          className="font-bold"
                          style={{
                            color: hero.marginPct >= 25 ? colors.ganancia : colors.gasto,
                          }}
                        >
                          {hero.marginPct.toFixed(1)}% margen
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className="text-sm sm:text-base font-headline font-black tabular-nums leading-tight"
                    style={{ color: accentForFilter }}
                  >
                    {filter === 'ganancias'
                      ? `+${fmtCompact(hero.profitMXN)}`
                      : filter === 'liquidez'
                      ? fmtCompact(hero.revenueMXN)
                      : filter === 'volumen'
                      ? `${hero.qtySold} u.`
                      : hero.qtySold === 0
                      ? fmtCompact(hero.capitalParadoMXN)
                      : `${hero.marginPct.toFixed(1)}%`}
                  </div>
                  <div className="text-[10px] text-on-surface-variant tabular-nums">
                    {filter === 'peores' && hero.qtySold === 0
                      ? 'en inventario'
                      : fmt(hero.revenueMXN)}
                  </div>
                </div>
              </div>
            </button>
          )}

          {/* Barras comparativas enriquecidas con composición real */}
          <div className="space-y-3">
            {ranked.map((item, idx) => {
              const barPct = Math.max(
                10,
                Math.round((getPrimaryMetric(item) / maxMetric) * 100)
              );
              const profitShareOfRev =
                item.revenueMXN > 0
                  ? Math.max(0, Math.min(100, (item.profitMXN / item.revenueMXN) * 100))
                  : 0;
              const shareOfTop =
                filter === 'ganancias' && sumProfit > 0
                  ? (item.profitMXN / sumProfit) * 100
                  : filter === 'liquidez' && sumRevenue > 0
                  ? (item.revenueMXN / sumRevenue) * 100
                  : filter === 'volumen' && sumQty > 0
                  ? (item.qtySold / sumQty) * 100
                  : 0;

              return (
                <button
                  key={`${filter}-${item.product.id}`}
                  type="button"
                  onClick={() => onSelectProduct(item.product.id)}
                  className="w-full text-left group space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className="w-5 h-5 rounded-md text-[10px] font-mono font-extrabold flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor:
                            idx === 0 ? `${accentForFilter}25` : 'var(--color-surface-container-high)',
                          color: idx === 0 ? accentForFilter : 'var(--color-on-surface-variant)',
                        }}
                      >
                        {idx + 1}
                      </span>
                      <span className="text-xs font-bold text-on-surface truncate group-hover:text-primary transition-colors">
                        {item.product.nombre}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {filter === 'peores' ? (
                        item.qtySold === 0 ? (
                          <span
                            className="text-[9px] font-extrabold px-1.5 py-0.5 rounded uppercase"
                            style={{
                              backgroundColor: `${colors.gasto}22`,
                              color: colors.gasto,
                            }}
                          >
                            0 ventas · {fmtCompact(item.capitalParadoMXN)}
                          </span>
                        ) : (
                          <span
                            className="text-[9px] font-extrabold px-1.5 py-0.5 rounded"
                            style={{
                              backgroundColor: `${colors.gasto}22`,
                              color: colors.gasto,
                            }}
                          >
                            Margen {item.marginPct.toFixed(1)}%
                          </span>
                        )
                      ) : (
                        <>
                          <span className="text-[10px] font-semibold text-on-surface-variant tabular-nums">
                            {shareOfTop.toFixed(0)}%
                          </span>
                          <span
                            className="text-xs font-headline font-extrabold tabular-nums"
                            style={{ color: accentForFilter }}
                          >
                            {filter === 'ganancias'
                              ? `+${fmt(item.profitMXN)}`
                              : filter === 'liquidez'
                              ? fmt(item.revenueMXN)
                              : `${item.qtySold} u.`}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Barra visual con animación fluida + composición costo/ganancia */}
                  <div className="h-3.5 rounded-lg bg-surface-container-high/70 overflow-hidden p-[2px]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${barPct}%` }}
                      transition={{ duration: 0.45, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-md overflow-hidden flex"
                      style={{
                        backgroundColor:
                          filter === 'peores'
                            ? colors.gasto
                            : filter === 'volumen'
                            ? 'var(--color-primary)'
                            : colors.ingreso,
                      }}
                    >
                      {/* En Ganancias y Liquidez mostramos dentro de la barra cuánto es Ganancia real */}
                      {(filter === 'ganancias' || filter === 'liquidez') &&
                        profitShareOfRev > 0 && (
                          <div
                            style={{
                              width: `${profitShareOfRev}%`,
                              backgroundColor: colors.ganancia,
                            }}
                            className="h-full"
                          />
                        )}
                    </motion.div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-on-surface-variant tabular-nums">
                    <span>
                      {item.qtySold} u. vendidas · Stock: {item.stockActual}
                    </span>
                    <span>
                      {filter === 'peores'
                        ? item.qtySold === 0
                          ? `Capital parado: ${fmt(item.capitalParadoMXN)}`
                          : `Ganancia: ${fmt(item.profitMXN)}`
                        : `Ingreso: ${fmt(item.revenueMXN)} · Margen ${item.marginPct.toFixed(0)}%`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Pie con totales y leyenda de composición */}
          <div className="pt-2.5 border-t border-outline-variant/50 flex flex-wrap items-center justify-between gap-2 text-[10px] text-on-surface-variant">
            {(filter === 'ganancias' || filter === 'liquidez') ? (
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: colors.ganancia }}
                  />
                  Ganancia
                </span>
                <span className="flex items-center gap-1">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: colors.ingreso }}
                  />
                  Costo/Ingreso
                </span>
              </div>
            ) : (
              <span>
                {filter === 'peores'
                  ? `Capital sin rotación: ${fmt(sumCapitalParado)}`
                  : `${sumQty} unidades en el Top ${ranked.length}`}
              </span>
            )}

            <span className="font-bold text-on-surface tabular-nums">
              {filter === 'ganancias'
                ? `Total: +${fmt(sumProfit)}`
                : filter === 'liquidez'
                ? `Total: ${fmt(sumRevenue)}`
                : filter === 'volumen'
                ? fmt(sumRevenue)
                : `${ranked.length} en revisión`}
            </span>
          </div>
        </div>
      ) : (
        /* VISTA LISTA DETALLADA */
        <div className="bg-surface-container rounded-2xl border border-outline-variant overflow-hidden divide-y divide-outline-variant/40">
          {ranked.map((item, index) => {
            const badges = getProductBadges(item.product, batches, sales);
            const categoria = categories.find((c) => c.id === item.product.categoriaId);

            return (
              <div
                key={`${filter}-list-${item.product.id}`}
                onClick={() => onSelectProduct(item.product.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectProduct(item.product.id);
                  }
                }}
                className="w-full flex items-center gap-2.5 p-2.5 text-left cursor-pointer hover:bg-surface-container-high/60 transition-colors"
              >
                <span
                  className="w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-[10px] font-extrabold"
                  style={{
                    backgroundColor:
                      index === 0 ? `${accentForFilter}22` : 'var(--color-surface-container-high)',
                    color: index === 0 ? accentForFilter : 'var(--color-on-surface-variant)',
                  }}
                >
                  {index + 1}
                </span>

                <div className="w-10 h-10 shrink-0 rounded-lg overflow-hidden bg-surface-container-lowest border border-outline-variant flex items-center justify-center">
                  {item.product.imagen ? (
                    <ImagenZoom
                      src={item.product.imagen}
                      alt={item.product.nombre}
                      className="w-full h-full object-cover"
                      imgClassName="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="material-symbols-outlined text-on-surface-variant text-lg">
                      inventory_2
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1 min-w-0">
                    <h3 className="text-xs font-bold text-on-surface truncate">
                      {item.product.nombre}
                    </h3>
                    {badges.length > 0 && (
                      <span className="text-[10px] shrink-0">{badges.join(' ')}</span>
                    )}
                  </div>
                  <p className="text-[10px] text-on-surface-variant truncate">
                    {categoria?.nombre ?? 'General'} ·{' '}
                    <strong className="font-bold text-on-surface">
                      {item.qtySold} u.
                    </strong>{' '}
                    · Stock {item.stockActual}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  {filter === 'peores' && item.qtySold === 0 ? (
                    <>
                      <p
                        className="text-[11px] font-bold tabular-nums"
                        style={{ color: colors.gasto }}
                      >
                        {fmt(item.capitalParadoMXN)}
                      </p>
                      <p className="text-[9px] font-bold text-on-surface-variant">
                        sin ventas
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-[11px] font-bold text-on-surface tabular-nums">
                        {fmt(item.revenueMXN)}
                      </p>
                      <p
                        className="text-[9px] font-bold tabular-nums"
                        style={{
                          color: item.profitMXN >= 0 ? colors.ganancia : colors.gasto,
                        }}
                      >
                        {item.profitMXN >= 0 ? '+' : ''}
                        {fmt(item.profitMXN)} ({item.marginPct.toFixed(0)}%)
                      </p>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
