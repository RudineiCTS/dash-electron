import React, { useMemo, useState } from "react";
import { fmtInt, fmtPct } from "../../utils/industryFormat";

/* -------------------------------------------------------------------------- */
/* Paleta                                                                      */
/* -------------------------------------------------------------------------- */

/** Cores por origem, iguais às do relatório de referência (Power BI). */
const ORIGIN_COLORS: Record<string, string> = {
    TELEVENDAS: "#e11d1d",
    TABLET: "#8a8a8a",
    "OP.LOGÍSTICA": "#0f6a9b",
    "OP.LOGISTICA": "#0f6a9b",
    INTERNET: "#ff9900",
    CPD: "#66cc00",
};
const FALLBACK_COLORS = ["#7c3aed", "#0891b2", "#be185d", "#a16207", "#4d7c0f", "#475569", "#b91c1c", "#1d4ed8"];

export function originColor(name: string, index: number): string {
    return ORIGIN_COLORS[name.trim().toUpperCase()] ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length];
}

export const NAVY = "#1e2a78";
export const ORANGE = "#f5921e";

/* -------------------------------------------------------------------------- */
/* Estrutura: cartão e título de seção                                         */
/* -------------------------------------------------------------------------- */

interface ReportCardProps {
    title: string;
    subtitle?: string;
    actions?: React.ReactNode;
    className?: string;
    children: React.ReactNode;
}

export const ReportCard: React.FC<ReportCardProps> = ({ title, subtitle, actions, className = "", children }) => (
    <div className={`flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm font-poppins ${className}`.trim()}>
        <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col">
                <h3 className="text-sm font-semibold text-other-secondaryBlue">{title}</h3>
                {subtitle && <span className="text-xs text-gray-400">{subtitle}</span>}
            </div>
            {actions}
        </div>
        {children}
    </div>
);

export interface LegendItem {
    label: string;
    color: string;
}

export const Legend: React.FC<{ items: LegendItem[] }> = ({ items }) => (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
        {items.map((item) => (
            <span key={item.label} className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: item.color }} />
                {item.label}
            </span>
        ))}
    </div>
);

export const EmptyChart: React.FC<{ message?: string }> = ({ message = "Sem dados para o filtro selecionado" }) => (
    <div className="flex h-40 items-center justify-center text-sm text-gray-400">{message}</div>
);

/* -------------------------------------------------------------------------- */
/* Eixo Y (grade) compartilhado pelos gráficos de barras                        */
/* -------------------------------------------------------------------------- */

const GRID_STEPS = 4;

function niceMax(value: number): number {
    if (value <= 0) return 1;
    const exp = Math.pow(10, Math.floor(Math.log10(value)));
    const frac = value / exp;
    const nice = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 2.5 ? 2.5 : frac <= 5 ? 5 : 10;
    return nice * exp;
}

const AXIS_WIDTH = 64;

/** Grade horizontal + rótulos do eixo Y. Ocupa a largura toda do gráfico; as linhas começam depois do eixo. */
const GridLines: React.FC<{ max: number; formatAxis: (v: number) => string }> = ({ max, formatAxis }) => (
    <>
        {Array.from({ length: GRID_STEPS + 1 }, (_, i) => {
            const value = (max / GRID_STEPS) * i;
            return (
                <div key={i} className="absolute left-0 right-0" style={{ bottom: `${(i / GRID_STEPS) * 100}%` }}>
                    <span
                        className="absolute -top-2 left-0 whitespace-nowrap pr-2 text-right text-[10px] text-gray-400"
                        style={{ width: AXIS_WIDTH }}
                    >
                        {formatAxis(value)}
                    </span>
                    <div className="border-t border-gray-100" style={{ marginLeft: AXIS_WIDTH }} />
                </div>
            );
        })}
    </>
);


/* -------------------------------------------------------------------------- */
/* Colunas simples (com comparativo opcional)                                  */
/* -------------------------------------------------------------------------- */

export interface ColumnDatum {
    label: string;
    value: number;
    /** valor de comparação (ex.: mesmo mês do ano anterior) */
    compare?: number | null;
}

interface ColumnChartProps {
    data: ColumnDatum[];
    formatValue: (v: number) => string;
    formatFull?: (v: number) => string;
    formatAxis?: (v: number) => string;
    color?: string;
    compareColor?: string;
    mainLabel?: string;
    compareLabel?: string;
    height?: number;
}

export const ColumnChart: React.FC<ColumnChartProps> = ({
    data,
    formatValue,
    formatFull,
    formatAxis,
    color = "#8a8a8a",
    compareColor = "#d1d5db",
    mainLabel = "Período",
    compareLabel = "Mesmo mês do ano anterior",
    height = 240,
}) => {
    const hasCompare = data.some((d) => d.compare != null);
    const max = useMemo(
        () => niceMax(Math.max(...data.flatMap((d) => [d.value, d.compare ?? 0]), 0) * 1.08),
        [data]
    );
    if (data.length === 0) return <EmptyChart />;
    const full = formatFull ?? formatValue;
    const minColWidth = data.length > 12 ? 56 : 0;

    return (
        <div className="flex flex-col gap-2">
            <div className="overflow-x-auto pt-3">
                <div
                    className="relative"
                    style={{ height, paddingLeft: AXIS_WIDTH, minWidth: minColWidth ? AXIS_WIDTH + minColWidth * data.length : undefined }}
                >
                    <div className="absolute inset-0">
                        <GridLines max={max} formatAxis={formatAxis ?? formatValue} />
                    </div>
                    <div className="relative flex h-full items-end gap-2" style={{ paddingBottom: 0 }}>
                        {data.map((d) => (
                            <div key={d.label} className="relative flex h-full flex-1 items-end justify-center gap-1">
                                <Bar
                                    value={d.value}
                                    max={max}
                                    color={color}
                                    label={formatValue(d.value)}
                                    title={`${d.label}: ${full(d.value)}`}
                                />
                                {hasCompare && (
                                    <Bar
                                        value={d.compare ?? 0}
                                        max={max}
                                        color={compareColor}
                                        label={d.compare != null ? formatValue(d.compare) : ""}
                                        title={d.compare != null ? `${d.label} (ano anterior): ${full(d.compare)}` : "Sem dados"}
                                        muted
                                    />
                                )}
                            </div>
                        ))}
                    </div>
                </div>
                <div className="flex gap-2" style={{ paddingLeft: AXIS_WIDTH, minWidth: minColWidth ? AXIS_WIDTH + minColWidth * data.length : undefined }}>
                    {data.map((d) => (
                        <div key={d.label} className="flex-1 pt-1 text-center text-[11px] text-gray-500">
                            {d.label}
                        </div>
                    ))}
                </div>
            </div>
            {hasCompare && (
                <Legend
                    items={[
                        { label: mainLabel, color },
                        { label: compareLabel, color: compareColor },
                    ]}
                />
            )}
        </div>
    );
};

const Bar: React.FC<{
    value: number;
    max: number;
    color: string;
    label: string;
    title: string;
    muted?: boolean;
}> = ({ value, max, color, label, title, muted }) => (
    <div className="relative flex h-full w-full max-w-[56px] flex-1 items-end" title={title}>
        <div
            className="w-full rounded-t-sm transition-[height]"
            style={{ height: `${Math.max((value / max) * 100, value > 0 ? 0.5 : 0)}%`, background: color }}
        />
        {label && (
            <span
                className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] ${muted ? "text-gray-400" : "font-medium text-gray-700"}`}
                style={{ bottom: `calc(${Math.max((value / max) * 100, 0)}% + 2px)` }}
            >
                {label}
            </span>
        )}
    </div>
);

/* -------------------------------------------------------------------------- */
/* Colunas empilhadas (absoluto / % do total)                                  */
/* -------------------------------------------------------------------------- */

export interface Series {
    key: string;
    label: string;
    color: string;
}

interface StackedChartProps {
    categories: string[];
    series: Series[];
    /** valores por série, alinhados a `categories` */
    values: Record<string, number[]>;
    formatValue: (v: number) => string;
    formatAxis?: (v: number) => string;
    height?: number;
    defaultMode?: "abs" | "pct";
}

export const StackedColumnChart: React.FC<StackedChartProps> = ({
    categories,
    series,
    values,
    formatValue,
    formatAxis,
    height = 240,
    defaultMode = "abs",
}) => {
    const [mode, setMode] = useState<"abs" | "pct">(defaultMode);

    const totals = useMemo(
        () => categories.map((_, i) => series.reduce((sum, s) => sum + Math.max(values[s.key]?.[i] ?? 0, 0), 0)),
        [categories, series, values]
    );
    const max = useMemo(() => (mode === "pct" ? 100 : niceMax(Math.max(...totals, 0) * 1.08)), [mode, totals]);

    if (categories.length === 0 || series.length === 0) return <EmptyChart />;
    const minColWidth = categories.length > 12 ? 56 : 0;
    const axis = mode === "pct" ? (v: number) => `${Math.round(v)}%` : formatAxis ?? formatValue;

    return (
        <div className="flex flex-col gap-2">
            <div className="flex justify-end">
                <ModeToggle mode={mode} onChange={setMode} />
            </div>
            <div className="overflow-x-auto pt-3">
                <div
                    className="relative"
                    style={{ height, paddingLeft: AXIS_WIDTH, minWidth: minColWidth ? AXIS_WIDTH + minColWidth * categories.length : undefined }}
                >
                    <div className="absolute inset-0">
                        <GridLines max={max} formatAxis={axis} />
                    </div>
                    <div className="relative flex h-full items-end gap-2">
                        {categories.map((cat, i) => {
                            const total = totals[i];
                            const colHeight = mode === "pct" ? 100 : (total / max) * 100;
                            return (
                                <div key={cat} className="relative flex h-full flex-1 items-end justify-center">
                                    <div
                                        className="relative flex w-full max-w-[64px] flex-col-reverse overflow-hidden rounded-t-sm"
                                        style={{ height: `${colHeight}%` }}
                                        title={[cat, ...series.map((s) => `${s.label}: ${formatValue(values[s.key]?.[i] ?? 0)}`)].join("\n")}
                                    >
                                        {series.map((s) => {
                                            const v = Math.max(values[s.key]?.[i] ?? 0, 0);
                                            const share = total > 0 ? (v / total) * 100 : 0;
                                            if (share <= 0) return null;
                                            return (
                                                <div
                                                    key={s.key}
                                                    className="flex items-center justify-center text-[10px] font-medium text-white"
                                                    style={{ height: `${share}%`, background: s.color }}
                                                >
                                                    {share >= 7 ? fmtPct(share, 0) : ""}
                                                </div>
                                            );
                                        })}
                                    </div>
                                    {mode === "abs" && total > 0 && (
                                        <span
                                            className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-medium text-gray-700"
                                            style={{ bottom: `calc(${colHeight}% + 2px)` }}
                                        >
                                            {formatValue(total)}
                                        </span>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
                <div className="flex gap-2" style={{ paddingLeft: AXIS_WIDTH, minWidth: minColWidth ? AXIS_WIDTH + minColWidth * categories.length : undefined }}>
                    {categories.map((cat) => (
                        <div key={cat} className="flex-1 pt-1 text-center text-[11px] text-gray-500">
                            {cat}
                        </div>
                    ))}
                </div>
            </div>
            <Legend items={series.map((s) => ({ label: s.label, color: s.color }))} />
        </div>
    );
};

const ModeToggle: React.FC<{ mode: "abs" | "pct"; onChange: (m: "abs" | "pct") => void }> = ({ mode, onChange }) => (
    <div className="flex rounded-lg bg-gray-100 p-0.5 text-[11px]">
        {(["abs", "pct"] as const).map((m) => (
            <button
                key={m}
                type="button"
                onClick={() => onChange(m)}
                className={`cursor-pointer rounded-md px-2 py-0.5 transition-colors ${
                    mode === m ? "bg-white font-medium text-other-secondaryBlue shadow-sm" : "text-gray-500"
                }`}
            >
                {m === "abs" ? "Absoluto" : "% do total"}
            </button>
        ))}
    </div>
);

/* -------------------------------------------------------------------------- */
/* Linhas múltiplas (SVG) — ticket médio, SKU por cliente                       */
/* -------------------------------------------------------------------------- */

interface MultiLineChartProps {
    categories: string[];
    series: Series[];
    /** null = sem dado no mês (quebra a linha) */
    values: Record<string, (number | null)[]>;
    formatValue: (v: number) => string;
}

const VB_W = 520;
const VB_PAD = { left: 56, right: 14, top: 14, bottom: 26 };

export const MultiLineChart: React.FC<MultiLineChartProps> = ({ categories, series, values, formatValue }) => {
    const [hover, setHover] = useState<number | null>(null);
    const vbH = 260;

    const max = useMemo(() => {
        const all = series.flatMap((s) => (values[s.key] ?? []).filter((v): v is number => v != null));
        return niceMax(Math.max(...all, 0) * 1.08);
    }, [series, values]);

    if (categories.length === 0 || series.length === 0) return <EmptyChart />;

    const plotW = VB_W - VB_PAD.left - VB_PAD.right;
    const plotH = vbH - VB_PAD.top - VB_PAD.bottom;
    const x = (i: number) => VB_PAD.left + (categories.length === 1 ? plotW / 2 : (i * plotW) / (categories.length - 1));
    const y = (v: number) => VB_PAD.top + plotH - (v / max) * plotH;

    const paths = series.map((s) => {
        const pts = values[s.key] ?? [];
        const segments: string[] = [];
        let current = "";
        pts.forEach((v, i) => {
            if (v == null) {
                if (current) segments.push(current);
                current = "";
                return;
            }
            current += `${current ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)} `;
        });
        if (current) segments.push(current);
        return segments;
    });

    return (
        <div className="flex flex-col gap-2">
            <div className="relative">
                <svg viewBox={`0 0 ${VB_W} ${vbH}`} className="h-auto w-full">
                    {Array.from({ length: GRID_STEPS + 1 }, (_, i) => {
                        const v = (max / GRID_STEPS) * i;
                        return (
                            <g key={i}>
                                <line x1={VB_PAD.left} x2={VB_W - VB_PAD.right} y1={y(v)} y2={y(v)} stroke="#f1f2f5" />
                                <text x={VB_PAD.left - 6} y={y(v) + 3} textAnchor="end" fontSize="10" fill="#9ca3af">
                                    {formatValue(v)}
                                </text>
                            </g>
                        );
                    })}
                    {categories.map((c, i) => (
                        <text key={c} x={x(i)} y={vbH - 8} textAnchor="middle" fontSize="11" fill="#6b7280">
                            {c}
                        </text>
                    ))}
                    {hover != null && (
                        <line x1={x(hover)} x2={x(hover)} y1={VB_PAD.top} y2={VB_PAD.top + plotH} stroke="#cbd5e1" strokeDasharray="3 3" />
                    )}
                    {series.map((s, si) =>
                        paths[si].map((d, k) => <path key={`${s.key}-${k}`} d={d} fill="none" stroke={s.color} strokeWidth="2" />)
                    )}
                    {series.map((s) =>
                        (values[s.key] ?? []).map((v, i) =>
                            v == null ? null : <circle key={`${s.key}-${i}`} cx={x(i)} cy={y(v)} r={hover === i ? 4.5 : 3} fill={s.color} />
                        )
                    )}
                    {categories.map((c, i) => (
                        <rect
                            key={`hit-${c}`}
                            x={x(i) - plotW / categories.length / 2}
                            y={0}
                            width={plotW / categories.length}
                            height={vbH}
                            fill="transparent"
                            onMouseEnter={() => setHover(i)}
                            onMouseLeave={() => setHover(null)}
                        />
                    ))}
                </svg>
                {hover != null && (
                    <div
                        className="pointer-events-none absolute top-0 z-10 w-max -translate-x-1/2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs shadow-lg"
                        style={{ left: `${(x(hover) / VB_W) * 100}%` }}
                    >
                        <div className="mb-1 font-semibold text-gray-700">{categories[hover]}</div>
                        {series.map((s) => (
                            <div key={s.key} className="flex items-center justify-between gap-4">
                                <span className="flex items-center gap-1.5 text-gray-500">
                                    <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
                                    {s.label}
                                </span>
                                <span className="font-medium text-gray-800">
                                    {values[s.key]?.[hover] == null ? "—" : formatValue(values[s.key][hover] as number)}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
            <Legend items={series.map((s) => ({ label: s.label, color: s.color }))} />
        </div>
    );
};

/* -------------------------------------------------------------------------- */
/* Positivação: carteira ativa × positivados × positivação total                */
/* -------------------------------------------------------------------------- */

export interface PositivationDatum {
    label: string;
    activeClients: number;
    clients: number;
    clientsAll: number;
}

export const PositivationChart: React.FC<{ data: PositivationDatum[]; height?: number }> = ({ data, height = 260 }) => {
    const max = useMemo(
        () => niceMax(Math.max(...data.flatMap((d) => [d.activeClients, d.clientsAll, d.clients]), 0) * 1.08),
        [data]
    );
    if (data.length === 0) return <EmptyChart />;
    const minColWidth = data.length > 12 ? 64 : 0;

    return (
        <div className="flex flex-col gap-2">
            <div className="overflow-x-auto pt-3">
                <div
                    className="relative"
                    style={{ height, paddingLeft: AXIS_WIDTH, minWidth: minColWidth ? AXIS_WIDTH + minColWidth * data.length : undefined }}
                >
                    <div className="absolute inset-0">
                        <GridLines max={max} formatAxis={fmtInt} />
                    </div>
                    <div className="relative flex h-full items-end gap-2">
                        {data.map((d) => (
                            <div
                                key={d.label}
                                className="relative flex h-full flex-1 items-end justify-center"
                                title={`${d.label}\nClientes ativos: ${fmtInt(d.activeClients)}\nPositivação (fabricante): ${fmtInt(d.clients)}\nPositivação total: ${fmtInt(d.clientsAll)}`}
                            >
                                <div
                                    className="relative w-full max-w-[64px] rounded-t-sm"
                                    style={{ height: `${(d.activeClients / max) * 100}%`, background: "#33699c" }}
                                />
                                <div
                                    className="absolute w-1/2 max-w-[28px] rounded-t-sm"
                                    style={{ height: `${(d.clients / max) * 100}%`, background: "#e11d1d", bottom: 0 }}
                                />
                                <div
                                    className="absolute w-full max-w-[64px]"
                                    style={{ bottom: `${(d.clientsAll / max) * 100}%`, borderTop: "3px solid #f5921e" }}
                                />
                                <span
                                    className="absolute left-1/2 -translate-x-1/2 text-[10px] font-medium text-gray-800"
                                    style={{ bottom: `calc(${(d.clients / max) * 100}% + 2px)` }}
                                >
                                    {fmtInt(d.clients)}
                                </span>
                                <span
                                    className="absolute left-1/2 -translate-x-1/2 text-[10px] font-medium text-orange-600"
                                    style={{ bottom: `calc(${(d.clientsAll / max) * 100}% + 4px)` }}
                                >
                                    {fmtInt(d.clientsAll)}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
                <div className="flex gap-2" style={{ paddingLeft: AXIS_WIDTH, minWidth: minColWidth ? AXIS_WIDTH + minColWidth * data.length : undefined }}>
                    {data.map((d) => (
                        <div key={d.label} className="flex-1 pt-1 text-center text-[11px] text-gray-500">
                            <div>{d.label}</div>
                            <div className="font-semibold text-red-600">
                                {d.activeClients > 0 ? fmtPct((d.clients / d.activeClients) * 100) : "—"}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
            <Legend
                items={[
                    { label: "Clientes ativos (carteira)", color: "#33699c" },
                    { label: "Positivação (fabricante filtrado)", color: "#e11d1d" },
                    { label: "Positivação total (qualquer fabricante)", color: "#f5921e" },
                ]}
            />
            <span className="text-[11px] text-gray-400">% em vermelho abaixo do mês = positivação ÷ clientes ativos.</span>
        </div>
    );
};

/* -------------------------------------------------------------------------- */
/* Barras horizontais (quebras por dimensão)                                    */
/* -------------------------------------------------------------------------- */

export interface HBarDatum {
    label: string;
    value: number;
    caption?: string;
}

export const HorizontalBars: React.FC<{
    data: HBarDatum[];
    formatValue: (v: number) => string;
    color?: string;
}> = ({ data, formatValue, color = NAVY }) => {
    if (data.length === 0) return <EmptyChart />;
    const max = Math.max(...data.map((d) => d.value), 1);
    return (
        <div className="flex flex-col gap-1.5">
            {data.map((d) => (
                <div key={d.label} className="flex items-center gap-2 text-xs" title={`${d.label}: ${formatValue(d.value)}`}>
                    <span className="w-40 shrink-0 truncate text-gray-600">{d.label}</span>
                    <div className="relative h-4 flex-1 rounded bg-gray-100">
                        <div className="h-full rounded" style={{ width: `${(d.value / max) * 100}%`, background: color }} />
                    </div>
                    <span className="w-28 shrink-0 text-right font-medium text-gray-700">{formatValue(d.value)}</span>
                    {d.caption && <span className="w-14 shrink-0 text-right text-gray-400">{d.caption}</span>}
                </div>
            ))}
        </div>
    );
};
