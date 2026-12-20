import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { formatMoney, formatMoneyCompact } from '../utils/calculations';
import { ChartConfig, ChartType, Currency, MetricColors } from '../types';
import {
  normalizeChartType,
  resolveChartConfig,
  resolveMetricColors,
} from '../lib/theme';

export interface ChartDataPoint {
  label: string;
  ingresos: number;
  gastos: number;
  gananciaReal: number;
}

interface ChartRendererProps {
  data: ChartDataPoint[];
  chartType?: ChartType | 'lineas' | 'puntos' | 'radial';
  displayCurrency: Currency;
  exchangeRate: number;
  metricColors?: Partial<MetricColors>;
  chartConfig?: Partial<ChartConfig>;
  height?: number;
  showLegend?: boolean;
  selectedIndex?: number | null;
  onSelectPoint?: (index: number | null) => void;
}

export const ChartRenderer: React.FC<ChartRendererProps> = ({
  data,
  chartType = 'barras',
  displayCurrency,
  exchangeRate,
  metricColors,
  chartConfig,
  height = 190,
  showLegend = true,
  selectedIndex = null,
  onSelectPoint,
}) => {
  const mode = normalizeChartType(chartType);
  const colors = resolveMetricColors(metricColors);
  const cfg = resolveChartConfig(chartConfig);

  // Garantiza al menos una serie visible
  const showIng = cfg.showIngresos || (!cfg.showGastos && !cfg.showGanancia);
  const showGas = cfg.showGastos;
  const showGan = cfg.showGanancia;

  const maxVal = Math.max(
    ...data.flatMap((d) => [
      showIng ? d.ingresos : 0,
      showGas ? d.gastos : 0,
      showGan ? Math.max(0, d.gananciaReal) : 0,
    ]),
    1
  );

  const maxStackedVal = Math.max(
    ...data.map((d) => Math.max(d.ingresos, d.gastos + Math.max(0, d.gananciaReal))),
    1
  );

  const maxAbsNet = Math.max(
    ...data.map((d) => Math.abs(d.gananciaReal)),
    1
  );

  const compact = (v: number) => formatMoneyCompact(v, displayCurrency, exchangeRate);
  const full = (v: number) => formatMoney(v, displayCurrency, exchangeRate);
  // Altura exacta en px para el área útil de barras (evita desfases de % en flex en Safari/iOS)
  const barTrackHeight = Math.max(84, height - (cfg.showValues ? 54 : 42));

  const selectedPt =
    selectedIndex !== null && data[selectedIndex] ? data[selectedIndex] : null;
  const selectedMarginPct =
    selectedPt && selectedPt.ingresos > 0
      ? (selectedPt.gananciaReal / selectedPt.ingresos) * 100
      : 0;

  if (data.length === 0) {
    return (
      <div
        className="w-full flex flex-col items-center justify-center border border-dashed border-outline-variant/50 rounded-xl p-4 text-center bg-surface-container-lowest/50"
        style={{ height: `${height}px` }}
      >
        <span className="material-symbols-outlined text-3xl text-outline mb-1">
          bar_chart
        </span>
        <p className="text-xs font-bold text-on-surface-variant">Sin registros en este periodo</p>
        <p className="text-[10px] text-outline mt-0.5">
          Registra ventas y gastos para visualizar tus métricas
        </p>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-2.5">
      {/* DESGLOSE FLOTANTE AL SELECCIONAR UNA BARRA / PUNTO */}
      <AnimatePresence>
        {selectedPt && (
          <motion.div
            key={`float-${selectedIndex}`}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="w-full rounded-xl bg-surface/95 backdrop-blur-md border border-primary/40 shadow-lg p-2.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] font-headline font-extrabold text-on-surface truncate">
                  {selectedPt.label}
                </span>
                {selectedPt.ingresos > 0 && (
                  <span
                    className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full shrink-0"
                    style={{
                      backgroundColor:
                        selectedPt.gananciaReal >= 0
                          ? `${colors.ganancia}22`
                          : `${colors.gasto}22`,
                      color:
                        selectedPt.gananciaReal >= 0 ? colors.ganancia : colors.gasto,
                    }}
                  >
                    Margen {selectedMarginPct.toFixed(1)}%
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => onSelectPoint?.(null)}
                className="w-5 h-5 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0"
                title="Cerrar desglose"
              >
                <span className="material-symbols-outlined text-[13px]">close</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-left">
              <div
                className="rounded-lg px-2 py-1.5 border"
                style={{
                  backgroundColor: `${colors.ingreso}14`,
                  borderColor: `${colors.ingreso}35`,
                }}
              >
                <span
                  className="block text-[8.5px] font-bold uppercase tracking-wider"
                  style={{ color: colors.ingreso }}
                >
                  Ingreso
                </span>
                <span className="block text-[11px] font-headline font-extrabold text-on-surface tabular-nums truncate">
                  {full(selectedPt.ingresos)}
                </span>
              </div>

              <div
                className="rounded-lg px-2 py-1.5 border"
                style={{
                  backgroundColor: `${colors.gasto}14`,
                  borderColor: `${colors.gasto}35`,
                }}
              >
                <span
                  className="block text-[8.5px] font-bold uppercase tracking-wider"
                  style={{ color: colors.gasto }}
                >
                  Gasto
                </span>
                <span
                  className="block text-[11px] font-headline font-extrabold tabular-nums truncate"
                  style={{ color: colors.gasto }}
                >
                  {full(selectedPt.gastos)}
                </span>
              </div>

              <div
                className="rounded-lg px-2 py-1.5 border"
                style={{
                  backgroundColor: `${colors.ganancia}14`,
                  borderColor: `${colors.ganancia}35`,
                }}
              >
                <span
                  className="block text-[8.5px] font-bold uppercase tracking-wider"
                  style={{ color: colors.ganancia }}
                >
                  Ganancia
                </span>
                <span
                  className="block text-[11px] font-headline font-extrabold tabular-nums truncate"
                  style={{
                    color: selectedPt.gananciaReal >= 0 ? colors.ganancia : colors.gasto,
                  }}
                >
                  {selectedPt.gananciaReal >= 0 ? '+' : ''}
                  {full(selectedPt.gananciaReal)}
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ÁREA DE GRÁFICA */}
      <div
        className="w-full relative flex items-stretch gap-1 pt-2.5 pb-2 pl-1 pr-1.5 bg-surface-container-lowest/30 rounded-xl border border-outline-variant/30 overflow-hidden"
        style={{ height: `${height}px` }}
      >
        {/* Escala de referencia en el eje Y (máximo, mitad y $0) */}
        {mode !== 'flujo' && (
          <div className="flex flex-col justify-between items-end pr-1.5 pb-5 pt-1 text-[8px] font-mono text-on-surface-variant/65 shrink-0 select-none pointer-events-none z-10">
            <span>{compact(mode === 'apiladas' ? maxStackedVal : maxVal)}</span>
            <span>{compact((mode === 'apiladas' ? maxStackedVal : maxVal) / 2)}</span>
            <span>$0</span>
          </div>
        )}

        {/* Contenedor interior de la gráfica */}
        <div className="relative flex-1 min-w-0 h-full overflow-hidden">
          {/* Líneas guía horizontales */}
          {cfg.showGrid && mode !== 'flujo' && (
            <div className="absolute inset-x-1 top-1.5 bottom-5 flex flex-col justify-between pointer-events-none opacity-20">
              <div className="border-b border-outline w-full h-px" />
              <div className="border-b border-outline w-full h-px" />
              <div className="border-b border-outline w-full h-px" />
            </div>
          )}

        {/* 1. BARRAS AGRUPADAS */}
        {mode === 'barras' && (
          <div
            className="w-full h-full z-10 overflow-x-auto overflow-y-hidden overscroll-x-contain"
            role="region"
            aria-label="Barras agrupadas: desliza para recorrer los periodos"
          >
            <div className="h-full w-full flex items-end gap-1 px-0.5">
              {data.map((pt, idx) => {
                const isToday = pt.label.startsWith('Hoy');
                const hasActivity = pt.ingresos > 0 || pt.gastos > 0 || pt.gananciaReal !== 0;
                const pxIngreso =
                  pt.ingresos > 0
                    ? Math.max(4, Math.round((pt.ingresos / maxVal) * barTrackHeight))
                    : isToday && !hasActivity
                    ? 3
                    : 0;
                const pxGasto =
                  pt.gastos > 0
                    ? Math.max(4, Math.round((pt.gastos / maxVal) * barTrackHeight))
                    : 0;
                const pxGanancia =
                  pt.gananciaReal > 0
                    ? Math.max(4, Math.round((pt.gananciaReal / maxVal) * barTrackHeight))
                    : isToday && !hasActivity
                    ? 3
                    : 0;
                const isSelected = selectedIndex === idx;
                const topValue = showGan
                  ? pt.gananciaReal
                  : showIng
                  ? pt.ingresos
                  : pt.gastos;

                return (
                  <div
                    key={idx}
                    onClick={() => onSelectPoint?.(isSelected ? null : idx)}
                    className={`flex-1 min-w-[42px] shrink-0 flex flex-col items-center justify-end h-full group cursor-pointer transition-all rounded-lg px-0.5 py-0.5 ${
                      isSelected
                        ? 'bg-primary/20 ring-1 ring-primary shadow-sm'
                        : isToday
                        ? 'bg-primary/5 hover:bg-primary/10 border border-primary/20'
                        : 'hover:bg-surface-container-high/50'
                    }`}
                    title={`${pt.label}: Ingreso ${full(pt.ingresos)} | Gasto ${full(pt.gastos)} | Ganancia ${full(pt.gananciaReal)}`}
                  >
                    {cfg.showValues && (
                      <div className="h-3 flex items-end justify-center shrink-0 mb-0.5">
                        {hasActivity && (
                          <span
                            className="text-[8px] font-bold leading-none tabular-nums"
                            style={{
                              color:
                                showGan && pt.gananciaReal < 0
                                  ? colors.gasto
                                  : showGan
                                  ? colors.ganancia
                                  : showIng
                                  ? colors.ingreso
                                  : colors.gasto,
                            }}
                          >
                            {compact(topValue)}
                          </span>
                        )}
                      </div>
                    )}

                    <div
                      style={{ height: `${barTrackHeight}px` }}
                      className="w-full flex items-end justify-center gap-0.5 shrink-0"
                    >
                      {showIng && (
                        <div
                          style={{
                            height: `${pxIngreso}px`,
                            backgroundColor: colors.ingreso,
                            opacity: isSelected ? 1 : 0.9,
                          }}
                          className="w-2.5 rounded-t-sm transition-[height,opacity,filter] duration-300 ease-out group-hover:brightness-110"
                        />
                      )}
                      {showGas && (
                        <div
                          style={{
                            height: `${pxGasto}px`,
                            backgroundColor: colors.gasto,
                            opacity: isSelected ? 1 : 0.9,
                          }}
                          className="w-2.5 rounded-t-sm transition-[height,opacity,filter] duration-300 ease-out group-hover:brightness-110"
                        />
                      )}
                      {showGan && (
                        <div
                          style={{
                            height: `${pxGanancia}px`,
                            backgroundColor: colors.ganancia,
                            opacity: isSelected ? 1 : 0.95,
                          }}
                          className="w-2.5 rounded-t-sm transition-[height,opacity,filter] duration-300 ease-out group-hover:brightness-110 shadow-sm"
                        />
                      )}
                    </div>

                    <span
                      className={`text-[9px] font-bold mt-1 text-center whitespace-nowrap leading-none shrink-0 transition-colors ${
                        isSelected
                          ? 'text-primary font-extrabold'
                          : isToday
                          ? 'text-primary font-black bg-primary/20 px-1 py-0.5 rounded-full ring-1 ring-primary/40'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {pt.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 2. ÁREA Y TENDENCIA (curvas con degradado + nodos clicables) */}
        {mode === 'area' && (
          <div className="w-full h-full z-10 overflow-x-auto overflow-y-hidden overscroll-x-contain">
            <div
              className="h-full flex flex-col justify-between px-2"
              style={{ minWidth: `${Math.max(100, data.length * 46)}px`, width: '100%' }}
            >
              <div className="relative flex-1 w-full">
                <svg
                  className="w-full h-full overflow-visible"
                  viewBox="0 0 100 44"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient id="margen-gan-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={colors.ganancia} stopOpacity="0.34" />
                      <stop offset="100%" stopColor={colors.ganancia} stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="margen-ing-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={colors.ingreso} stopOpacity="0.18" />
                      <stop offset="100%" stopColor={colors.ingreso} stopOpacity="0" />
                    </linearGradient>
                  </defs>

                  {showIng && data.length > 1 && (
                    <>
                      <path
                        d={`M ${data
                          .map((p, i) => {
                            const x = (i / Math.max(1, data.length - 1)) * 100;
                            const y = 40 - (p.ingresos / maxVal) * 34;
                            return `${x.toFixed(1)},${y.toFixed(1)}`;
                          })
                          .join(' L ')} L 100,42 L 0,42 Z`}
                        fill="url(#margen-ing-grad)"
                      />
                      <path
                        d={`M ${data
                          .map((p, i) => {
                            const x = (i / Math.max(1, data.length - 1)) * 100;
                            const y = 40 - (p.ingresos / maxVal) * 34;
                            return `${x.toFixed(1)},${y.toFixed(1)}`;
                          })
                          .join(' L ')}`}
                        fill="none"
                        stroke={colors.ingreso}
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </>
                  )}

                  {showGas && data.length > 1 && (
                    <path
                      d={`M ${data
                        .map((p, i) => {
                          const x = (i / Math.max(1, data.length - 1)) * 100;
                          const y = 40 - (p.gastos / maxVal) * 34;
                          return `${x.toFixed(1)},${y.toFixed(1)}`;
                        })
                        .join(' L ')}`}
                      fill="none"
                      stroke={colors.gasto}
                      strokeWidth="1.5"
                      strokeDasharray="2.2 2"
                      strokeLinecap="round"
                    />
                  )}

                  {showGan && data.length > 1 && (
                    <>
                      <path
                        d={`M ${data
                          .map((p, i) => {
                            const x = (i / Math.max(1, data.length - 1)) * 100;
                            const y = 40 - (Math.max(0, p.gananciaReal) / maxVal) * 34;
                            return `${x.toFixed(1)},${y.toFixed(1)}`;
                          })
                          .join(' L ')} L 100,42 L 0,42 Z`}
                        fill="url(#margen-gan-grad)"
                      />
                      <path
                        d={`M ${data
                          .map((p, i) => {
                            const x = (i / Math.max(1, data.length - 1)) * 100;
                            const y = 40 - (Math.max(0, p.gananciaReal) / maxVal) * 34;
                            return `${x.toFixed(1)},${y.toFixed(1)}`;
                          })
                          .join(' L ')}`}
                        fill="none"
                        stroke={colors.ganancia}
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </>
                  )}
                </svg>

                {/* Nodos interactivos posicionados en porcentaje exacto (no se deforman) */}
                {data.map((p, i) => {
                  const leftPct = data.length === 1 ? 50 : (i / (data.length - 1)) * 100;
                  const topGanPct = ((40 - (Math.max(0, p.gananciaReal) / maxVal) * 34) / 44) * 100;
                  const topIngPct = ((40 - (p.ingresos / maxVal) * 34) / 44) * 100;
                  const isSelected = selectedIndex === i;
                  const dotTop = showGan ? topGanPct : topIngPct;
                  const dotColor = showGan ? colors.ganancia : colors.ingreso;

                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => onSelectPoint?.(isSelected ? null : i)}
                      style={{ left: `${leftPct}%`, top: `${dotTop}%` }}
                      title={`${p.label}: Ingreso ${full(p.ingresos)} | Gasto ${full(p.gastos)} | Ganancia ${full(p.gananciaReal)}`}
                      className="absolute -translate-x-1/2 -translate-y-1/2 group p-1.5 cursor-pointer"
                    >
                      <span
                        className={`block rounded-full transition-all border-2 border-surface ${
                          isSelected ? 'w-3.5 h-3.5 scale-110' : 'w-2.5 h-2.5 group-hover:scale-125'
                        }`}
                        style={{ backgroundColor: dotColor }}
                      />
                      {cfg.showValues && (p.ingresos > 0 || p.gananciaReal !== 0) && (
                        <span
                          className="absolute -top-3.5 left-1/2 -translate-x-1/2 text-[8px] font-bold whitespace-nowrap pointer-events-none"
                          style={{ color: dotColor }}
                        >
                          {compact(showGan ? p.gananciaReal : p.ingresos)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="w-full flex justify-between pt-1">
                {data.map((p, i) => {
                  const isSelected = selectedIndex === i;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => onSelectPoint?.(isSelected ? null : i)}
                      className={`text-[9px] font-bold px-1 py-0.5 rounded transition-all cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? 'bg-primary text-on-primary shadow-sm font-extrabold'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 3. BARRAS APILADAS (COMPOSICIÓN DE MARGEN: GASTO + GANANCIA) */}
        {mode === 'apiladas' && (
          <div
            className="w-full h-full z-10 overflow-x-auto overflow-y-hidden overscroll-x-contain"
            role="region"
            aria-label="Barras apiladas: proporción de gastos y ganancia por periodo"
          >
            <div className="h-full w-full flex items-end gap-1.5 px-1">
              {data.map((pt, idx) => {
                const isSelected = selectedIndex === idx;
                const isToday = pt.label.startsWith('Hoy');
                const posGan = Math.max(0, pt.gananciaReal);
                const totalBar = pt.gastos + posGan;
                const totalHeightPct =
                  totalBar > 0 ? Math.max(6, Math.round((totalBar / maxStackedVal) * 100)) : 0;
                const gastoShare = totalBar > 0 ? (pt.gastos / totalBar) * 100 : 0;
                const ganShare = totalBar > 0 ? (posGan / totalBar) * 100 : 0;
                const marginPct =
                  pt.ingresos > 0 ? Math.round((pt.gananciaReal / pt.ingresos) * 100) : 0;

                return (
                  <div
                    key={idx}
                    onClick={() => onSelectPoint?.(isSelected ? null : idx)}
                    className={`flex-1 min-w-[44px] shrink-0 flex flex-col items-center justify-end h-full group cursor-pointer transition-all rounded-lg p-0.5 ${
                      isSelected
                        ? 'bg-primary/20 ring-1 ring-primary shadow-sm'
                        : isToday
                        ? 'bg-primary/5 border border-primary/20'
                        : 'hover:bg-surface-container-high/50'
                    }`}
                    title={`${pt.label}: Ingreso ${full(pt.ingresos)} | Gastos ${full(pt.gastos)} | Ganancia ${full(pt.gananciaReal)} (${marginPct}%)`}
                  >
                    {cfg.showValues && (
                      <div className="h-3 flex items-end justify-center shrink-0 mb-0.5">
                        {totalBar > 0 && (
                          <span
                            className="text-[8px] font-extrabold leading-none"
                            style={{ color: marginPct >= 0 ? colors.ganancia : colors.gasto }}
                          >
                            {marginPct}%
                          </span>
                        )}
                      </div>
                    )}

                    <div
                      style={{ height: `${barTrackHeight}px` }}
                      className="w-full flex items-end justify-center shrink-0"
                    >
                      <div
                        style={{
                          height: `${
                            totalBar > 0
                              ? Math.max(6, Math.round((totalBar / maxStackedVal) * barTrackHeight))
                              : 0
                          }px`,
                        }}
                        className="w-6 rounded-t-md overflow-hidden flex flex-col-reverse bg-surface-container-high/40 transition-[height,filter] duration-300 ease-out group-hover:brightness-110"
                      >
                        {showGas && gastoShare > 0 && (
                          <div
                            style={{
                              height: `${gastoShare}%`,
                              backgroundColor: colors.gasto,
                            }}
                            className="w-full"
                          />
                        )}
                        {showGan && ganShare > 0 && (
                          <div
                            style={{
                              height: `${ganShare}%`,
                              backgroundColor: colors.ganancia,
                            }}
                            className="w-full"
                          />
                        )}
                      </div>
                    </div>

                    <span
                      className={`text-[9px] font-bold mt-1 text-center whitespace-nowrap leading-none ${
                        isSelected ? 'text-primary font-extrabold' : 'text-on-surface-variant'
                      }`}
                    >
                      {pt.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. FLUJO NETO DIVERGENTE (±0: ganancia arriba, pérdida abajo) */}
        {mode === 'flujo' && (
          <div
            className="w-full h-full z-10 overflow-x-auto overflow-y-hidden overscroll-x-contain"
            role="region"
            aria-label="Flujo neto diario: ganancia arriba de cero, pérdida abajo"
          >
            <div className="h-full w-full flex flex-col px-1">
              <div className="relative flex-1 flex items-stretch gap-1">
                {/* Línea base $0 */}
                <div className="absolute left-0 right-0 top-1/2 border-t border-dashed border-outline/60 pointer-events-none" />

                {data.map((pt, idx) => {
                  const isSelected = selectedIndex === idx;
                  const net = pt.gananciaReal;
                  const pct =
                    net !== 0 ? Math.max(8, Math.round((Math.abs(net) / maxAbsNet) * 100)) : 0;
                  const isPos = net >= 0;

                  return (
                    <div
                      key={idx}
                      onClick={() => onSelectPoint?.(isSelected ? null : idx)}
                      className={`flex-1 min-w-[44px] shrink-0 flex flex-col cursor-pointer rounded-lg px-0.5 transition-all ${
                        isSelected ? 'bg-primary/20 ring-1 ring-primary' : 'hover:bg-surface-container-high/40'
                      }`}
                      title={`${pt.label}: Flujo Neto ${full(net)} (Ingresos ${full(pt.ingresos)})`}
                    >
                      {/* Mitad superior (positivo) */}
                      <div className="flex-1 flex flex-col items-center justify-end pb-0.5">
                        {isPos && cfg.showValues && net > 0 && (
                          <span
                            className="text-[8px] font-bold mb-0.5 leading-none"
                            style={{ color: colors.ganancia }}
                          >
                            +{compact(net)}
                          </span>
                        )}
                        {isPos && pct > 0 && (
                          <div
                            style={{
                              height: `${pct}%`,
                              backgroundColor: colors.ganancia,
                            }}
                            className="w-5 rounded-t-sm transition-all"
                          />
                        )}
                      </div>

                      {/* Mitad inferior (negativo) */}
                      <div className="flex-1 flex flex-col items-center justify-start pt-0.5">
                        {!isPos && pct > 0 && (
                          <div
                            style={{
                              height: `${pct}%`,
                              backgroundColor: colors.gasto,
                            }}
                            className="w-5 rounded-b-sm transition-all"
                          />
                        )}
                        {!isPos && cfg.showValues && (
                          <span
                            className="text-[8px] font-bold mt-0.5 leading-none"
                            style={{ color: colors.gasto }}
                          >
                            {compact(net)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-1 pt-1">
                {data.map((pt, idx) => {
                  const isSelected = selectedIndex === idx;
                  return (
                    <div
                      key={idx}
                      onClick={() => onSelectPoint?.(isSelected ? null : idx)}
                      className={`flex-1 min-w-[44px] shrink-0 text-center text-[9px] font-bold cursor-pointer whitespace-nowrap ${
                        isSelected ? 'text-primary font-extrabold' : 'text-on-surface-variant'
                      }`}
                    >
                      {pt.label}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
        </div>
      </div>

      {/* LEYENDA */}
      {showLegend && (
        <div className="flex items-center justify-center flex-wrap gap-3 text-[10px] font-semibold text-on-surface-variant pt-0.5">
          {showIng && mode !== 'apiladas' && mode !== 'flujo' && (
            <div className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-sm inline-block"
                style={{ backgroundColor: colors.ingreso }}
              />
              <span>Ingresos</span>
            </div>
          )}
          {showGas && (
            <div className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-sm inline-block"
                style={{ backgroundColor: colors.gasto }}
              />
              <span>{mode === 'flujo' ? 'Pérdida' : 'Gastos'}</span>
            </div>
          )}
          {showGan && (
            <div className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-sm inline-block"
                style={{ backgroundColor: colors.ganancia }}
              />
              <span>Ganancia Real</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
