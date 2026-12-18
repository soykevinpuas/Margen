import type { ChartConfig, ChartType, MetricColors } from '../types';

export const DEFAULT_METRIC_COLORS: MetricColors = {
  ingreso: '#8b5cf6', // Violeta
  gasto: '#f43f5e',   // Rosa / Rojo
  ganancia: '#10b981', // Esmeralda
};

export const DEFAULT_CHART_CONFIG: ChartConfig = {
  showIngresos: true,
  showGastos: true,
  showGanancia: true,
  showValues: false,
  showGrid: true,
};

export interface AccentThemeOption {
  id: string;
  name: string;
  hex: string;
  onPrimary: string;
}

export const ACCENT_THEMES: AccentThemeOption[] = [
  { id: 'emerald', name: 'Esmeralda', hex: '#10b981', onPrimary: '#022c22' },
  { id: 'cyan', name: 'Cian Neón', hex: '#06b6d4', onPrimary: '#083344' },
  { id: 'blue', name: 'Cobalto', hex: '#3b82f6', onPrimary: '#eff6ff' },
  { id: 'indigo', name: 'Índigo', hex: '#6366f1', onPrimary: '#eef2ff' },
  { id: 'violet', name: 'Violeta', hex: '#8b5cf6', onPrimary: '#f5f3ff' },
  { id: 'fuchsia', name: 'Fucsia', hex: '#d946ef', onPrimary: '#fdf4ff' },
  { id: 'rose', name: 'Rosa Cobre', hex: '#f43f5e', onPrimary: '#fff1f2' },
  { id: 'orange', name: 'Naranja', hex: '#f97316', onPrimary: '#431407' },
  { id: 'amber', name: 'Ámbar', hex: '#f59e0b', onPrimary: '#451a03' },
  { id: 'gold', name: 'Oro', hex: '#eab308', onPrimary: '#422006' },
  { id: 'lime', name: 'Lima', hex: '#84cc16', onPrimary: '#1a2e05' },
  { id: 'teal', name: 'Turquesa', hex: '#14b8a6', onPrimary: '#042f2e' },
];

export interface BackgroundThemeOption {
  id: string;
  name: string;
  bg: string;
  surface: string;
  container: string;
  containerHigh: string;
  containerHighest: string;
  onSurface: string;
  onSurfaceVariant: string;
  outline: string;
  outlineVariant: string;
  isLight?: boolean;
}

export const BACKGROUND_THEMES: BackgroundThemeOption[] = [
  {
    id: 'dark',
    name: 'Oscuro Margen',
    bg: '#090d16',
    surface: '#111827',
    container: '#1f2937',
    containerHigh: '#374151',
    containerHighest: '#4b5563',
    onSurface: '#f9fafb',
    onSurfaceVariant: '#9ca3af',
    outline: '#374151',
    outlineVariant: '#1f2937',
  },
  {
    id: 'black',
    name: 'AMOLED Negro',
    bg: '#000000',
    surface: '#0a0a0a',
    container: '#161616',
    containerHigh: '#262626',
    containerHighest: '#363636',
    onSurface: '#fafafa',
    onSurfaceVariant: '#a1a1aa',
    outline: '#27272a',
    outlineVariant: '#18181b',
  },
  {
    id: 'charcoal',
    name: 'Gris Carbón',
    bg: '#121212',
    surface: '#1c1c1c',
    container: '#282828',
    containerHigh: '#383838',
    containerHighest: '#4a4a4a',
    onSurface: '#f5f5f5',
    onSurfaceVariant: '#a3a3a3',
    outline: '#404040',
    outlineVariant: '#262626',
  },
  {
    id: 'midnight',
    name: 'Azul Noche',
    bg: '#0b132b',
    surface: '#14203d',
    container: '#1e2d4f',
    containerHigh: '#2c3f68',
    containerHighest: '#3b5280',
    onSurface: '#f8fafc',
    onSurfaceVariant: '#94a3b8',
    outline: '#334155',
    outlineVariant: '#1e293b',
  },
  {
    id: 'slate',
    name: 'Azul Abismo',
    bg: '#0f172a',
    surface: '#1e293b',
    container: '#283548',
    containerHigh: '#334155',
    containerHighest: '#475569',
    onSurface: '#f8fafc',
    onSurfaceVariant: '#94a3b8',
    outline: '#475569',
    outlineVariant: '#1e293b',
  },
  {
    id: 'indigo_deep',
    name: 'Índigo Deep',
    bg: '#0d0b1e',
    surface: '#171332',
    container: '#231e47',
    containerHigh: '#322b61',
    containerHighest: '#433b7a',
    onSurface: '#f5f3ff',
    onSurfaceVariant: '#a5b4fc',
    outline: '#3730a3',
    outlineVariant: '#251f52',
  },
  {
    id: 'zinc',
    name: 'Gris Grafito',
    bg: '#18181b',
    surface: '#222226',
    container: '#2e2e33',
    containerHigh: '#3f3f46',
    containerHighest: '#52525b',
    onSurface: '#fafafa',
    onSurfaceVariant: '#a1a1aa',
    outline: '#3f3f46',
    outlineVariant: '#27272a',
  },
  {
    id: 'warm',
    name: 'Sombra Cálida',
    bg: '#1c1917',
    surface: '#262220',
    container: '#342f2c',
    containerHigh: '#44403c',
    containerHighest: '#57534e',
    onSurface: '#fafaf9',
    onSurfaceVariant: '#a8a29e',
    outline: '#44403c',
    outlineVariant: '#292524',
  },
  {
    id: 'emerald_dark',
    name: 'Bosque Oscuro',
    bg: '#051c14',
    surface: '#0a2b20',
    container: '#123e30',
    containerHigh: '#195441',
    containerHighest: '#226b54',
    onSurface: '#ecfdf5',
    onSurfaceVariant: '#a7f3d0',
    outline: '#065f46',
    outlineVariant: '#0c3b2c',
  },
  {
    id: 'wine_dark',
    name: 'Vino Nocturno',
    bg: '#1a0a12',
    surface: '#29111d',
    container: '#3b192a',
    containerHigh: '#4f2238',
    containerHighest: '#662d49',
    onSurface: '#fff1f2',
    onSurfaceVariant: '#fda4af',
    outline: '#6b213e',
    outlineVariant: '#3d1527',
  },
  {
    id: 'light_paper',
    name: 'Claro Papel',
    bg: '#f4f6f9',
    surface: '#ffffff',
    container: '#f1f5f9',
    containerHigh: '#e2e8f0',
    containerHighest: '#cbd5e1',
    onSurface: '#0f172a',
    onSurfaceVariant: '#475569',
    outline: '#cbd5e1',
    outlineVariant: '#e2e8f0',
    isLight: true,
  },
  {
    id: 'light_warm',
    name: 'Claro Crema',
    bg: '#faf8f5',
    surface: '#ffffff',
    container: '#f3efe8',
    containerHigh: '#e7e0d5',
    containerHighest: '#d6cdc0',
    onSurface: '#1c1917',
    onSurfaceVariant: '#57534e',
    outline: '#d6d3d1',
    outlineVariant: '#e7e5e4',
    isLight: true,
  },
];

export interface ThemePreset {
  id: string;
  name: string;
  primaryColor: string;
  backgroundColor: string;
  metricColors: MetricColors;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'margen_clasico',
    name: 'Margen Clásico',
    primaryColor: 'emerald',
    backgroundColor: 'dark',
    metricColors: { ingreso: '#8b5cf6', gasto: '#f43f5e', ganancia: '#10b981' },
  },
  {
    id: 'amoled_neon',
    name: 'AMOLED Neón',
    primaryColor: 'cyan',
    backgroundColor: 'black',
    metricColors: { ingreso: '#38bdf8', gasto: '#fb7185', ganancia: '#2dd4bf' },
  },
  {
    id: 'finanzas_pro',
    name: 'Finanzas Pro',
    primaryColor: 'blue',
    backgroundColor: 'slate',
    metricColors: { ingreso: '#60a5fa', gasto: '#f97316', ganancia: '#22c55e' },
  },
  {
    id: 'cyber_violet',
    name: 'Índigo Cyber',
    primaryColor: 'violet',
    backgroundColor: 'indigo_deep',
    metricColors: { ingreso: '#a78bfa', gasto: '#f472b6', ganancia: '#34d399' },
  },
  {
    id: 'cobre_calido',
    name: 'Cobre Cálido',
    primaryColor: 'amber',
    backgroundColor: 'warm',
    metricColors: { ingreso: '#f59e0b', gasto: '#ef4444', ganancia: '#84cc16' },
  },
  {
    id: 'claro_ejecutivo',
    name: 'Claro Ejecutivo',
    primaryColor: 'emerald',
    backgroundColor: 'light_paper',
    metricColors: { ingreso: '#6366f1', gasto: '#e11d48', ganancia: '#059669' },
  },
];

export const METRIC_SWATCHES = [
  '#8b5cf6', // Violeta
  '#3b82f6', // Azul
  '#06b6d4', // Cian
  '#10b981', // Esmeralda
  '#22c55e', // Verde
  '#84cc16', // Lima
  '#eab308', // Oro
  '#f59e0b', // Ámbar
  '#f97316', // Naranja
  '#f43f5e', // Rosa/Rojo
  '#ef4444', // Rojo
  '#ec4899', // Fucsia
];

export const CHART_TYPE_OPTIONS: {
  id: ChartType;
  name: string;
  icon: string;
  desc: string;
}[] = [
  {
    id: 'barras',
    name: 'Barras',
    icon: 'bar_chart',
    desc: 'Compara Ingreso, Gasto y Ganancia lado a lado',
  },
  {
    id: 'area',
    name: 'Área y Tendencia',
    icon: 'show_chart',
    desc: 'Curvas con degradado y nodos clicables',
  },
  {
    id: 'apiladas',
    name: 'Apiladas (Margen)',
    icon: 'stacked_bar_chart',
    desc: 'Proporción exacta de Gasto vs Ganancia en cada día',
  },
  {
    id: 'flujo',
    name: 'Flujo Neto (±)',
    icon: 'waterfall_chart',
    desc: 'Días positivos arriba y negativos abajo de $0',
  },
];

/** Normaliza tipos de gráfica heredados (lineas/puntos/radial) a los 4 nuevos tipos */
export function normalizeChartType(raw?: string): ChartType {
  if (raw === 'barras' || raw === 'area' || raw === 'apiladas' || raw === 'flujo') {
    return raw;
  }
  if (raw === 'lineas' || raw === 'puntos') return 'area';
  return 'barras';
}

export function resolveMetricColors(colors?: Partial<MetricColors>): MetricColors {
  return {
    ingreso: colors?.ingreso || DEFAULT_METRIC_COLORS.ingreso,
    gasto: colors?.gasto || DEFAULT_METRIC_COLORS.gasto,
    ganancia: colors?.ganancia || DEFAULT_METRIC_COLORS.ganancia,
  };
}

export function resolveChartConfig(config?: Partial<ChartConfig>): ChartConfig {
  return {
    showIngresos: config?.showIngresos ?? DEFAULT_CHART_CONFIG.showIngresos,
    showGastos: config?.showGastos ?? DEFAULT_CHART_CONFIG.showGastos,
    showGanancia: config?.showGanancia ?? DEFAULT_CHART_CONFIG.showGanancia,
    showValues: config?.showValues ?? DEFAULT_CHART_CONFIG.showValues,
    showGrid: config?.showGrid ?? DEFAULT_CHART_CONFIG.showGrid,
  };
}
