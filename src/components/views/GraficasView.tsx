import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { buildFinancialChartPoints, formatMoney } from '../../utils/calculations';
import { ChartRenderer, ChartDataPoint } from '../ChartRenderer';
import {
  CHART_TYPE_OPTIONS,
  normalizeChartType,
  resolveChartConfig,
  resolveMetricColors,
} from '../../lib/theme';
import type { ChartConfig, ChartType } from '../../types';

export const GraficasView: React.FC = () => {
  const { settings, updateSettings, sales, operatingExpenses } = useApp();
  const { displayCurrency, exchangeRate } = settings;
  const activeChartType = normalizeChartType(settings.chartType);
  const colors = resolveMetricColors(settings.metricColors);
  const chartCfg = resolveChartConfig(settings.chartConfig);

  const [period, setPeriod] = useState<'dia' | 'sem' | 'mes'>(() => {
    const saved = localStorage.getItem('margen_graficas_period');
    return saved === 'dia' || saved === 'sem' || saved === 'mes' ? saved : 'dia';
  });
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const handlePeriodChange = (p: 'dia' | 'sem' | 'mes') => {
    setPeriod(p);
    setSelectedIndex(null);
    localStorage.setItem('margen_graficas_period', p);
  };

  const handleChangeChartType = (next: ChartType) => {
    setSelectedIndex(null);
    updateSettings({ chartType: next });
  };

  const toggleChartFlag = (key: keyof ChartConfig) => {
    const next: ChartConfig = { ...chartCfg, [key]: !chartCfg[key] };
    // Evita apagar las 3 series al mismo tiempo
    if (!next.showIngresos && !next.showGastos && !next.showGanancia) return;
    updateSettings({ chartConfig: next });
  };

  // Puntos de gráfica calculados con el mismo criterio neto que Resumen y API
  const chartPoints: ChartDataPoint[] = buildFinancialChartPoints(
    sales,
    operatingExpenses,
    period
  );

  const selectedPoint =
    selectedIndex !== null && chartPoints[selectedIndex]
      ? chartPoints[selectedIndex]
      : null;

  const displayIngresado = selectedPoint
    ? selectedPoint.ingresos
    : chartPoints.reduce((sum, p) => sum + p.ingresos, 0);

  const displayGastado = selectedPoint
    ? selectedPoint.gastos
    : chartPoints.reduce((sum, p) => sum + p.gastos, 0);

  const displayGanancia = selectedPoint
    ? selectedPoint.gananciaReal
    : chartPoints.reduce((sum, p) => sum + p.gananciaReal, 0);

  // Desglose por canal de venta (histórico de ventas confirmadas)
  const channelStats = useMemo(() => {
    const confirmed = sales.filter((s) => s.estado === 'confirmada');
    const map = new Map<
      string,
      { ventas: number; ingresos: number; ganancia: number }
    >();
    for (const s of confirmed) {
      const canal = s.canalVenta?.trim() || 'Sin especificar';
      const curr = map.get(canal) ?? { ventas: 0, ingresos: 0, ganancia: 0 };
      curr.ventas += 1;
      curr.ingresos += s.ingresoTotalMXN || 0;
      curr.ganancia += s.gananciaVentaMXN || 0;
      map.set(canal, curr);
    }
    const totalIng = confirmed.reduce((acc, s) => acc + (s.ingresoTotalMXN || 0), 0);
    return Array.from(map.entries())
      .map(([canal, d]) => ({
        canal,
        ventas: d.ventas,
        ingresos: d.ingresos,
        ganancia: d.ganancia,
        sharePct: totalIng > 0 ? (d.ingresos / totalIng) * 100 : 0,
        marginPct: d.ingresos > 0 ? (d.ganancia / d.ingresos) * 100 : 0,
      }))
      .sort((a, b) => b.ganancia - a.ganancia);
  }, [sales]);

  return (
    <div className="flex flex-col w-full gap-4 px-4 py-4 pb-24">
      {/* Resumen principal: Ingresos vs Gastos vs Ganancia */}
      <div className="bg-surface-container rounded-xl p-4 shadow-sm flex flex-col gap-3 border border-outline-variant">
        <div className="flex justify-between items-center gap-2">
          <h2 className="text-on-surface text-sm font-headline font-bold flex items-center gap-1.5">
            <span className="material-symbols-outlined text-primary text-base">bar_chart</span>
            Resumen General
          </h2>

          {/* Selector de Periodo */}
          <div className="flex bg-surface-container-high rounded-lg p-1 border border-outline-variant">
            {(['dia', 'sem', 'mes'] as const).map((p) => (
              <button
                key={p}
                onClick={() => handlePeriodChange(p)}
                className={`px-2.5 py-1 text-xs font-bold rounded-[6px] transition-all ${
                  period === p
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant'
                }`}
              >
                {p === 'dia' ? 'Día' : p === 'sem' ? 'Sem' : 'Mes'}
              </button>
            ))}
          </div>
        </div>

        {/* 3 KPIs con los colores personalizables de Ingreso, Gasto y Ganancia */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <div
            className="bg-surface-container-high/60 rounded-xl p-2 flex flex-col border"
            style={{ borderColor: `${colors.ingreso}55` }}
          >
            <span
              className="text-[9px] font-bold uppercase tracking-wider"
              style={{ color: colors.ingreso }}
            >
              Ingresado
            </span>
            <span className="text-sm sm:text-base font-headline font-bold text-on-surface truncate">
              {formatMoney(displayIngresado, displayCurrency, exchangeRate)}
            </span>
          </div>

          <div
            className="bg-surface-container-high/60 rounded-xl p-2 flex flex-col border"
            style={{ borderColor: `${colors.gasto}55` }}
          >
            <span
              className="text-[9px] font-bold uppercase tracking-wider"
              style={{ color: colors.gasto }}
            >
              Gastado
            </span>
            <span
              className="text-sm sm:text-base font-headline font-bold truncate"
              style={{ color: colors.gasto }}
            >
              {formatMoney(displayGastado, displayCurrency, exchangeRate)}
            </span>
          </div>

          <div
            className="bg-surface-container-high/60 rounded-xl p-2 flex flex-col border"
            style={{ borderColor: `${colors.ganancia}55` }}
          >
            <span
              className="text-[9px] font-bold uppercase tracking-wider"
              style={{ color: colors.ganancia }}
            >
              Ganancia Libre
            </span>
            <span
              className="text-sm sm:text-base font-headline font-bold truncate"
              style={{ color: displayGanancia >= 0 ? colors.ganancia : colors.gasto }}
            >
              {formatMoney(displayGanancia, displayCurrency, exchangeRate)}
            </span>
          </div>
        </div>

        {/* Selector rápido de tipo de gráfica */}
        <div className="grid grid-cols-4 gap-1.5">
          {CHART_TYPE_OPTIONS.map((opt) => {
            const active = activeChartType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleChangeChartType(opt.id)}
                className={`py-1.5 px-1.5 rounded-lg border text-[10px] font-bold flex flex-col items-center gap-0.5 transition-all ${
                  active
                    ? 'bg-primary text-on-primary border-primary shadow-sm'
                    : 'bg-surface-container-high/50 text-on-surface-variant border-outline-variant hover:border-primary/50'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">{opt.icon}</span>
                <span className="truncate max-w-full">{opt.name.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>

        {/* Switches rápidos de series y etiquetas */}
        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          <button
            type="button"
            onClick={() => toggleChartFlag('showIngresos')}
            className={`px-2 py-1 rounded-full border font-bold flex items-center gap-1 transition-all ${
              chartCfg.showIngresos
                ? 'text-on-surface border-outline'
                : 'text-on-surface-variant/50 border-outline-variant/40 opacity-50'
            }`}
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: colors.ingreso }} />
            Ingresos
          </button>
          <button
            type="button"
            onClick={() => toggleChartFlag('showGastos')}
            className={`px-2 py-1 rounded-full border font-bold flex items-center gap-1 transition-all ${
              chartCfg.showGastos
                ? 'text-on-surface border-outline'
                : 'text-on-surface-variant/50 border-outline-variant/40 opacity-50'
            }`}
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: colors.gasto }} />
            Gastos
          </button>
          <button
            type="button"
            onClick={() => toggleChartFlag('showGanancia')}
            className={`px-2 py-1 rounded-full border font-bold flex items-center gap-1 transition-all ${
              chartCfg.showGanancia
                ? 'text-on-surface border-outline'
                : 'text-on-surface-variant/50 border-outline-variant/40 opacity-50'
            }`}
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: colors.ganancia }} />
            Ganancia
          </button>
          <button
            type="button"
            onClick={() => toggleChartFlag('showValues')}
            className={`ml-auto px-2 py-1 rounded-full border font-bold transition-all ${
              chartCfg.showValues
                ? 'bg-primary/15 text-primary border-primary/40'
                : 'text-on-surface-variant border-outline-variant'
            }`}
          >
            Valores $
          </button>
        </div>

        {/* Indicador de barra seleccionada */}
        <div className="flex items-center justify-between text-[10px] text-on-surface-variant font-medium">
          {selectedPoint ? (
            <div className="flex items-center gap-2 bg-primary/10 border border-primary/30 text-primary px-2.5 py-1 rounded-full font-bold">
              <span>
                Filtro activo: <strong>{selectedPoint.label}</strong>
              </span>
              <button
                type="button"
                onClick={() => setSelectedIndex(null)}
                className="hover:text-on-surface text-[11px] font-bold ml-1 bg-surface-container px-1.5 rounded-full border border-primary/20"
              >
                ✕ Ver todo
              </button>
            </div>
          ) : (
            <span className="text-on-surface-variant/70 italic text-[10px]">
              Desliza ↔ para recorrer periodos y toca un punto para ver su detalle
            </span>
          )}
        </div>

        {/* Gráfica principal */}
        <ChartRenderer
          data={chartPoints}
          chartType={activeChartType}
          displayCurrency={displayCurrency}
          exchangeRate={exchangeRate}
          metricColors={colors}
          chartConfig={chartCfg}
          height={210}
          showLegend={false}
          selectedIndex={selectedIndex}
          onSelectPoint={(idx) => setSelectedIndex(idx)}
        />
      </div>

      {/* Desglose por Canal de Venta */}
      {channelStats.length > 0 && (
        <div className="bg-surface-container rounded-xl p-4 shadow-sm flex flex-col gap-3 border border-outline-variant">
          <div className="flex items-center justify-between">
            <h3 className="text-on-surface text-sm font-headline font-bold flex items-center gap-1.5">
              <span className="material-symbols-outlined text-primary text-base">campaign</span>
              Rendimiento por Canal de Venta
            </h3>
            <span className="text-[10px] text-on-surface-variant font-semibold">
              {channelStats.length} {channelStats.length === 1 ? 'canal' : 'canales'}
            </span>
          </div>

          <div className="space-y-2.5">
            {channelStats.map((ch) => (
              <div key={ch.canal} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-bold text-on-surface truncate">{ch.canal}</span>
                    <span className="text-[10px] text-on-surface-variant shrink-0">
                      ({ch.ventas} {ch.ventas === 1 ? 'venta' : 'ventas'})
                    </span>
                  </div>
                  <div className="text-right shrink-0 flex items-center gap-2">
                    <span className="text-[11px] font-bold" style={{ color: colors.ganancia }}>
                      +{formatMoney(ch.ganancia, displayCurrency, exchangeRate)}
                    </span>
                    <span className="text-[10px] text-on-surface-variant font-semibold">
                      {ch.sharePct.toFixed(0)}%
                    </span>
                  </div>
                </div>
                <div className="w-full h-2 bg-surface-container-high rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(4, ch.sharePct))}%`,
                      backgroundColor: colors.ingreso,
                    }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-on-surface-variant">
                  <span>Ingresos: {formatMoney(ch.ingresos, displayCurrency, exchangeRate)}</span>
                  <span>Margen: {ch.marginPct.toFixed(1)}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
