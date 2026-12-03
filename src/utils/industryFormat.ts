const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const int = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

export const fmtMoney = (v: number | null | undefined) => (v == null ? "—" : brl.format(v));
export const fmtInt = (v: number | null | undefined) => (v == null ? "—" : int.format(Math.round(v)));
export const fmtDec = (v: number | null | undefined, digits = 1) =>
    v == null ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const fmtPct = (v: number | null | undefined, digits = 1) => (v == null ? "—" : `${fmtDec(v, digits)}%`);

/** R$ 1,2 mi / R$ 840 mil / R$ 950 — para rótulos de gráfico. */
export function fmtMoneyCompact(v: number): string {
    const abs = Math.abs(v);
    if (abs >= 1_000_000) return `R$ ${fmtDec(v / 1_000_000, 2)} mi`;
    if (abs >= 1_000) return `R$ ${fmtDec(v / 1_000, 0)} mil`;
    return `R$ ${fmtDec(v, 0)}`;
}

export function fmtIntCompact(v: number): string {
    const abs = Math.abs(v);
    if (abs >= 1_000_000) return `${fmtDec(v / 1_000_000, 1)} mi`;
    if (abs >= 10_000) return `${fmtDec(v / 1_000, 0)} mil`;
    return fmtInt(v);
}

/** Variação percentual entre dois valores; null quando a base é 0/indefinida. */
export function variationPct(current: number, previous: number | null | undefined): number | null {
    if (previous == null || previous === 0) return null;
    return ((current - previous) / Math.abs(previous)) * 100;
}

const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

/** "2026-02" → "Fev/26" */
export function fmtYearMonth(yearMonth: string): string {
    const [ano, mes] = yearMonth.split("-");
    const idx = Number(mes) - 1;
    if (!ano || Number.isNaN(idx) || idx < 0 || idx > 11) return yearMonth;
    return `${MESES_CURTOS[idx]}/${ano.slice(2)}`;
}

/** "2026-02" → "2025-02" */
export function previousYearOf(yearMonth: string): string {
    const [ano, mes] = yearMonth.split("-");
    return `${Number(ano) - 1}-${mes}`;
}
