import React from 'react';
import type { Currency } from '../../types';
import type { ActionProposalBlock, AgentVisualBlock } from '../../lib/agentEngine';
import { formatMoney } from '../../utils/calculations';

interface AgentDataCardsProps {
  blocks: AgentVisualBlock[];
  displayCurrency: Currency;
  exchangeRate: number;
  onConfirmProposal: (proposal: ActionProposalBlock) => void;
  onCancelProposal: (proposalId: string) => void;
}

export const AgentDataCards: React.FC<AgentDataCardsProps> = ({
  blocks,
  displayCurrency,
  exchangeRate,
  onConfirmProposal,
  onCancelProposal,
}) => {
  if (!blocks || blocks.length === 0) return null;

  const fmt = (mxn: number) => formatMoney(mxn, displayCurrency, exchangeRate);

  return (
    <div className="space-y-2.5 mt-2.5">
      {blocks.map((block, idx) => {
        if (block.type === 'kpi_grid') {
          const isPositive = block.gananciaNetaMXN >= 0;
          return (
            <div
              key={`kpi-${idx}`}
              className="bg-surface-container-lowest border border-outline-variant/70 rounded-xl p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-primary">
                    monitoring
                  </span>
                  <span className="text-xs font-headline font-bold text-on-surface">
                    {block.title}
                  </span>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 capitalize">
                  {block.subtitle}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="bg-surface-container rounded-lg p-2.5 border border-outline-variant/40">
                  <span className="block text-[10px] text-on-surface-variant font-medium">
                    Ingresos
                  </span>
                  <span className="text-sm font-headline font-bold text-on-surface">
                    {fmt(block.ingresosMXN)}
                  </span>
                  <span className="block text-[10px] text-on-surface-variant mt-0.5">
                    {block.numVentas} {block.numVentas === 1 ? 'venta' : 'ventas'} ·{' '}
                    {block.unidadesVendidas} u.
                  </span>
                </div>

                <div className="bg-surface-container rounded-lg p-2.5 border border-outline-variant/40">
                  <span className="block text-[10px] text-on-surface-variant font-medium">
                    Ganancia Neta
                  </span>
                  <span
                    className={`text-sm font-headline font-bold ${
                      isPositive ? 'text-tertiary' : 'text-error'
                    }`}
                  >
                    {fmt(block.gananciaNetaMXN)}
                  </span>
                  <span
                    className={`inline-block text-[10px] font-bold mt-0.5 ${
                      isPositive ? 'text-tertiary' : 'text-error'
                    }`}
                  >
                    {block.margenNetoPct.toFixed(1)}% margen neto
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[10px] pt-1 border-t border-outline-variant/30">
                <div>
                  <span className="block text-on-surface-variant">Costo FIFO</span>
                  <strong className="text-on-surface">{fmt(block.cogsMXN)}</strong>
                </div>
                <div>
                  <span className="block text-on-surface-variant">G. Venta</span>
                  <strong className="text-on-surface">{fmt(block.gastosVentaMXN)}</strong>
                </div>
                <div>
                  <span className="block text-on-surface-variant">G. Operativos</span>
                  <strong className="text-on-surface">{fmt(block.gastosOperativosMXN)}</strong>
                </div>
              </div>
            </div>
          );
        }

        if (block.type === 'channels_ranking') {
          return (
            <div
              key={`ch-${idx}`}
              className="bg-surface-container-lowest border border-outline-variant/70 rounded-xl p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-primary">
                    campaign
                  </span>
                  <span className="text-xs font-headline font-bold text-on-surface">
                    {block.title}
                  </span>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 capitalize">
                  {block.subtitle}
                </span>
              </div>

              {block.rows.length === 0 ? (
                <p className="text-[11px] text-on-surface-variant py-2 text-center">
                  No hay ventas confirmadas en este período.
                </p>
              ) : (
                <div className="space-y-2">
                  {block.rows.map((row, rIdx) => (
                    <div
                      key={row.canal}
                      className="bg-surface-container rounded-lg p-2.5 border border-outline-variant/40 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[10px] font-mono font-bold text-primary">
                            #{rIdx + 1}
                          </span>
                          <span className="text-xs font-bold text-on-surface truncate">
                            {row.canal}
                          </span>
                          <span className="text-[10px] text-on-surface-variant shrink-0">
                            ({row.ventas} v · {row.unidades} u)
                          </span>
                        </div>
                        <span className="text-xs font-headline font-bold text-tertiary shrink-0">
                          +{fmt(row.gananciaMXN)}
                        </span>
                      </div>

                      <div className="w-full h-1.5 bg-surface-container-lowest rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all"
                          style={{ width: `${Math.min(100, Math.max(3, row.participacionPct))}%` }}
                        />
                      </div>

                      <div className="flex justify-between text-[10px] text-on-surface-variant">
                        <span>Ingresos: {fmt(row.ingresosMXN)}</span>
                        <span>
                          {row.participacionPct.toFixed(1)}% del total · Margen{' '}
                          <strong className="text-on-surface">{row.margenPct.toFixed(1)}%</strong>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        }

        if (block.type === 'top_products') {
          return (
            <div
              key={`top-${idx}`}
              className="bg-surface-container-lowest border border-outline-variant/70 rounded-xl p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-primary">
                    emoji_events
                  </span>
                  <span className="text-xs font-headline font-bold text-on-surface">
                    {block.title}
                  </span>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 capitalize">
                  {block.subtitle}
                </span>
              </div>

              {block.rows.length === 0 ? (
                <p className="text-[11px] text-on-surface-variant py-2 text-center">
                  Sin ventas confirmadas en este período.
                </p>
              ) : (
                <div className="divide-y divide-outline-variant/30">
                  {block.rows.map((p, rIdx) => (
                    <div
                      key={p.productoId}
                      className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono font-bold text-primary">
                            {rIdx + 1}.
                          </span>
                          <span className="font-bold text-on-surface truncate">{p.nombre}</span>
                        </div>
                        <div className="text-[10px] text-on-surface-variant mt-0.5">
                          {p.unidades} u. vendidas · Stock: {p.stockActual} · Margen{' '}
                          {p.margenPct.toFixed(1)}%
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-headline font-bold text-tertiary">
                          +{fmt(p.gananciaMXN)}
                        </div>
                        <div className="text-[10px] text-on-surface-variant">
                          {fmt(p.ingresosMXN)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        }

        if (block.type === 'inventory_health') {
          return (
            <div
              key={`inv-${idx}`}
              className="bg-surface-container-lowest border border-outline-variant/70 rounded-xl p-3 space-y-2.5"
            >
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-primary">
                  inventory_2
                </span>
                <span className="text-xs font-headline font-bold text-on-surface">
                  {block.title}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-surface-container rounded-lg p-2 border border-outline-variant/40">
                  <span className="block text-[10px] text-on-surface-variant">Activos</span>
                  <strong className="text-sm font-headline text-on-surface">
                    {block.productosActivos}
                  </strong>
                </div>
                <div className="bg-surface-container rounded-lg p-2 border border-outline-variant/40">
                  <span className="block text-[10px] text-on-surface-variant">Unidades</span>
                  <strong className="text-sm font-headline text-on-surface">
                    {block.totalUnidades}
                  </strong>
                </div>
                <div className="bg-surface-container rounded-lg p-2 border border-outline-variant/40">
                  <span className="block text-[10px] text-on-surface-variant">Valor FIFO</span>
                  <strong className="text-xs font-headline text-primary">
                    {fmt(block.valorInventarioMXN)}
                  </strong>
                </div>
              </div>

              {block.agotados.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-error">
                    Agotados ({block.agotados.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {block.agotados.map((p) => (
                      <span
                        key={p.id}
                        className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-error/15 text-error border border-error/30"
                      >
                        {p.nombre}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {block.stockBajo.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                    Stock Bajo ({block.stockBajo.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {block.stockBajo.map((p) => (
                      <span
                        key={p.id}
                        className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30"
                      >
                        {p.nombre} ({p.stock}/{p.stockMinimo})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        }

        if (block.type === 'monthly_table') {
          return (
            <div
              key={`mon-${idx}`}
              className="bg-surface-container-lowest border border-outline-variant/70 rounded-xl p-3 space-y-2"
            >
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-primary">
                  calendar_month
                </span>
                <span className="text-xs font-headline font-bold text-on-surface">
                  {block.title}
                </span>
              </div>

              {block.rows.length === 0 ? (
                <p className="text-[11px] text-on-surface-variant py-2 text-center">
                  Aún no hay movimientos registrados.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] text-left">
                    <thead>
                      <tr className="text-[10px] text-on-surface-variant border-b border-outline-variant/40">
                        <th className="py-1.5 pr-2 font-bold">Mes</th>
                        <th className="py-1.5 px-2 text-right font-bold">Ingresos</th>
                        <th className="py-1.5 px-2 text-right font-bold">Ganancia</th>
                        <th className="py-1.5 pl-2 text-right font-bold">Margen</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/25">
                      {block.rows.map((r) => (
                        <tr key={r.mes}>
                          <td className="py-1.5 pr-2 font-mono font-bold text-on-surface">
                            {r.mes}
                          </td>
                          <td className="py-1.5 px-2 text-right text-on-surface">
                            {fmt(r.ingresosMXN)}
                          </td>
                          <td
                            className={`py-1.5 px-2 text-right font-bold ${
                              r.gananciaNetaMXN >= 0 ? 'text-tertiary' : 'text-error'
                            }`}
                          >
                            {fmt(r.gananciaNetaMXN)}
                          </td>
                          <td className="py-1.5 pl-2 text-right text-on-surface-variant font-semibold">
                            {r.margenNetoPct.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        }

        if (block.type === 'low_margin_list') {
          return (
            <div
              key={`low-${idx}`}
              className="bg-surface-container-lowest border border-outline-variant/70 rounded-xl p-3 space-y-2"
            >
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-amber-400">
                  warning
                </span>
                <span className="text-xs font-headline font-bold text-on-surface">
                  {block.title}
                </span>
              </div>

              {block.rows.length === 0 ? (
                <p className="text-[11px] text-tertiary py-1">
                  Ninguna venta por debajo de {block.thresholdPct}% de margen.
                </p>
              ) : (
                <div className="divide-y divide-outline-variant/30">
                  {block.rows.map((r) => (
                    <div
                      key={r.saleId}
                      className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-on-surface truncate">{r.producto}</div>
                        <div className="text-[10px] text-on-surface-variant">
                          {r.fecha} · {r.cantidad} u.
                          {r.canalVenta ? ` · ${r.canalVenta}` : ''}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-error/15 text-error">
                          {r.margenPorcentaje.toFixed(1)}%
                        </span>
                        <div className="text-[10px] text-on-surface-variant mt-0.5">
                          {fmt(r.gananciaVentaMXN)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        }

        if (block.type === 'action_proposal') {
          const isPending = block.status === 'pending';
          const isConfirmed = block.status === 'confirmed';
          const p = block.payload;

          return (
            <div
              key={block.proposalId}
              className={`rounded-xl p-3 border space-y-2.5 ${
                isConfirmed
                  ? 'bg-emerald-500/10 border-emerald-500/40'
                  : block.status === 'cancelled'
                  ? 'bg-surface-container-lowest border-outline-variant/40 opacity-60'
                  : 'bg-primary/5 border-primary/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-primary">
                    {p.kind === 'sale' ? 'point_of_sale' : 'receipt_long'}
                  </span>
                  <span className="text-xs font-headline font-bold text-on-surface">
                    {p.kind === 'sale' ? 'Confirmar Registro de Venta' : 'Confirmar Gasto Operativo'}
                  </span>
                </div>
                {!isPending && (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      isConfirmed
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : 'bg-surface-container text-on-surface-variant'
                    }`}
                  >
                    {isConfirmed ? 'Guardado ✓' : 'Cancelado'}
                  </span>
                )}
              </div>

              {p.kind === 'sale' ? (
                <div className="grid grid-cols-2 gap-2 text-[11px] bg-surface-container/80 rounded-lg p-2.5 border border-outline-variant/40">
                  <div className="col-span-2 flex items-center justify-between">
                    <span className="font-bold text-on-surface">{p.productoNombre}</span>
                    {p.canalVenta && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-primary/15 text-primary">
                        {p.canalVenta}
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="block text-[10px] text-on-surface-variant">Cantidad</span>
                    <strong className="text-on-surface">
                      {p.cantidad} u. (disp: {p.stockDisponible})
                    </strong>
                  </div>
                  <div className="text-right">
                    <span className="block text-[10px] text-on-surface-variant">Precio Unit.</span>
                    <strong className="text-on-surface">{fmt(p.precioVentaUnitarioMXN)}</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-on-surface-variant">Ingreso Total</span>
                    <strong className="text-on-surface">{fmt(p.ingresoTotalMXN)}</strong>
                  </div>
                  <div className="text-right">
                    <span className="block text-[10px] text-on-surface-variant">
                      Ganancia Est. (FIFO)
                    </span>
                    <strong className="text-tertiary">
                      +{fmt(p.gananciaEstimadaMXN)} ({p.margenEstimadoPct.toFixed(1)}%)
                    </strong>
                  </div>
                  {p.ubicacion && (
                    <div className="col-span-2 flex items-center gap-1.5 text-[10px] text-primary font-medium bg-primary/10 border border-primary/20 rounded-md px-2 py-1">
                      <span className="material-symbols-outlined text-[14px] shrink-0">
                        location_on
                      </span>
                      <span className="truncate">{p.ubicacion}</span>
                    </div>
                  )}
                  {p.notas && (
                    <div className="col-span-2 text-[10px] text-on-surface-variant italic">
                      Nota: {p.notas}
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 text-[11px] bg-surface-container/80 rounded-lg p-2.5 border border-outline-variant/40">
                  <div className="col-span-2 font-bold text-on-surface">{p.concepto}</div>
                  <div>
                    <span className="block text-[10px] text-on-surface-variant">Categoría</span>
                    <strong className="text-on-surface capitalize">{p.categoria}</strong>
                  </div>
                  <div className="text-right">
                    <span className="block text-[10px] text-on-surface-variant">Monto</span>
                    <strong className="text-error">{fmt(p.montoMXN)}</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-on-surface-variant">Fecha</span>
                    <strong className="text-on-surface">{p.fecha}</strong>
                  </div>
                  <div className="text-right">
                    <span className="block text-[10px] text-on-surface-variant">Tipo</span>
                    <strong className="text-on-surface">
                      {p.esRecurrente ? 'Recurrente' : 'Único'}
                    </strong>
                  </div>
                </div>
              )}

              {block.resultMessage && (
                <p className="text-[11px] font-semibold text-tertiary">{block.resultMessage}</p>
              )}

              {isPending && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onCancelProposal(block.proposalId)}
                    className="flex-1 py-2 rounded-lg bg-surface-container border border-outline-variant text-xs font-bold text-on-surface-variant hover:text-on-surface transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => onConfirmProposal(block)}
                    className="flex-1 py-2 rounded-lg bg-primary text-on-primary text-xs font-bold shadow-sm hover:opacity-95 active:scale-95 transition-all flex items-center justify-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[16px]">check_circle</span>
                    Confirmar
                  </button>
                </div>
              )}
            </div>
          );
        }

        return null;
      })}
    </div>
  );
};
