import React, { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { FiDownload } from "react-icons/fi";

import { SubTopicos } from "../ComponetesTelesales/SubTopicos/SubTopicos";
import Button from "../shared/Button/ButtonComponent";
import { useIndustryLookups, useIndustryReport } from "../../hook/useIndustryReport";
import {
    IndustryBreakdownRow,
    IndustryClientRow,
    IndustryLookupItem,
    IndustryMonthlyRow,
    IndustryProductRow,
    IndustryReportFilter,
    IndustryReportResponse,
} from "../../interfaces/IndustryReport";
import {
    fmtDec,
    fmtInt,
    fmtIntCompact,
    fmtMoney,
    fmtMoneyCompact,
    fmtPct,
    fmtYearMonth,
    previousYearOf,
    variationPct,
} from "../../utils/industryFormat";
import { exportIndustryReportToExcel } from "../../utils/industryReportExport";
import IndustryFilters, { defaultIndustryDraft, draftToFilter, IndustryFilterDraft } from "./IndustryFilters";
import {
    ColumnChart,
    EmptyChart,
    HorizontalBars,
    MultiLineChart,
    NAVY,
    originColor,
    PositivationChart,
    ReportCard,
    Series,
    StackedColumnChart,
} from "./charts";
import { AbcBadge, DeltaCell, SortableTable, TableColumn } from "./SortableTable";

/* -------------------------------------------------------------------------- */
/* Pequenos blocos                                                             */
/* -------------------------------------------------------------------------- */

const KpiCard: React.FC<{ label: string; value: string; caption?: React.ReactNode; accent?: string }> = ({
    label,
    value,
    caption,
    accent = "#f5921e",
}) => (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm font-poppins">
        <div className="h-1 w-full" style={{ background: accent }} />
        <div className="flex flex-col gap-1 p-4">
            <span className="text-[11px] font-bold uppercase tracking-wide text-gray-400">{label}</span>
            <span className="text-2xl font-semibold text-other-secondaryBlue">{value}</span>
            <span className="min-h-4 text-xs text-gray-500">{caption}</span>
        </div>
    </div>
);

const Delta: React.FC<{ value: number | null; suffix: string }> = ({ value, suffix }) =>
    value == null ? null : (
        <span className={value >= 0 ? "text-green-600" : "text-red-600"}>
            {value >= 0 ? "▲" : "▼"} {fmtPct(Math.abs(value))} {suffix}
        </span>
    );

const SkeletonBlock: React.FC<{ className?: string }> = ({ className = "" }) => (
    <div className={`animate-pulse rounded-2xl bg-gray-200/70 ${className}`} />
);

function describeFilter(draft: IndustryFilterDraft, lookups: ReturnType<typeof useIndustryLookups>["lookups"]): (string | number | null)[][] {
    const names = (ids: number[], list: IndustryLookupItem[] | undefined) =>
        ids.length === 0 ? "Todos" : ids.map((id) => list?.find((i) => i.id === id)?.name ?? `#${id}`).join("; ");
    return [
        ["Tipo de data", draft.tipoData === "dataPedido" ? "Data do pedido" : "Data de faturamento"],
        ["Período", `${dayjs(draft.startDate).format("DD/MM/YYYY")} a ${dayjs(draft.endDate).format("DD/MM/YYYY")}`],
        ["Fabricante", names(draft.idManufacturer, lookups?.manufacturers)],
        ["Linha de produto", names(draft.productLine, lookups?.productLines)],
        ["Produto", draft.products.length ? draft.products.map((p) => p.name).join("; ") : "Todos"],
        ["Origem", names(draft.origins, lookups?.origins)],
        ["Operação", names(draft.operations, lookups?.operations)],
        ["Supervisor atual", names(draft.supervisors, lookups?.supervisors)],
        ["Vendedor atual", names(draft.sellers, lookups?.sellers)],
        ["Categoria do cliente", names(draft.categories, lookups?.categories)],
        ["Bandeira", names(draft.banners, lookups?.banners)],
        ["Associação", names(draft.associations, lookups?.associations)],
    ];
}

/* -------------------------------------------------------------------------- */
/* Colunas das tabelas                                                         */
/* -------------------------------------------------------------------------- */

function breakdownColumns(nameHeader: string, opts: { parent?: boolean; active?: boolean } = {}): TableColumn<IndustryBreakdownRow>[] {
    return [
        { key: "name", header: nameHeader, render: (r) => <span className="font-medium">{r.name}</span>, sortValue: (r) => r.name },
        ...(opts.parent
            ? [{ key: "parent", header: "Supervisor", render: (r: IndustryBreakdownRow) => r.parentName ?? "—", sortValue: (r: IndustryBreakdownRow) => r.parentName ?? "" }]
            : []),
        { key: "sold", header: "Venda Total", align: "right", render: (r) => fmtMoney(r.soldValue), sortValue: (r) => r.soldValue },
        { key: "share", header: "% Part.", align: "right", render: (r) => fmtPct(r.sharePct), sortValue: (r) => r.sharePct },
        { key: "clients", header: "Clientes", align: "right", render: (r) => fmtInt(r.clients), sortValue: (r) => r.clients },
        ...(opts.active
            ? ([
                  { key: "active", header: "Ativos", align: "right", render: (r) => fmtInt(r.activeClients), sortValue: (r) => r.activeClients ?? 0 },
                  { key: "pos", header: "% Posit.", align: "right", render: (r) => fmtPct(r.positivationPct), sortValue: (r) => r.positivationPct ?? 0 },
                  {
                      key: "white",
                      header: "Ativos s/ compra",
                      align: "right",
                      render: (r) => (r.activeClients != null ? fmtInt(Math.max(r.activeClients - r.clients, 0)) : "—"),
                      sortValue: (r) => (r.activeClients != null ? r.activeClients - r.clients : 0),
                  },
              ] as TableColumn<IndustryBreakdownRow>[])
            : []),
        { key: "mix", header: "Mix", align: "right", render: (r) => fmtInt(r.mix), sortValue: (r) => r.mix },
        { key: "ticket", header: "Ticket Médio", align: "right", render: (r) => fmtMoney(r.ticketAverage), sortValue: (r) => r.ticketAverage },
    ];
}

/* -------------------------------------------------------------------------- */
/* Conteúdo do relatório                                                       */
/* -------------------------------------------------------------------------- */

const ReportBody: React.FC<{ report: IndustryReportResponse }> = ({ report }) => {
    const months = useMemo(() => [...report.monthly].sort((a, b) => a.yearMonth.localeCompare(b.yearMonth)), [report.monthly]);
    const prevMap = useMemo(() => new Map(report.previousYear.map((p) => [p.yearMonth, p])), [report.previousYear]);
    const labels = useMemo(() => months.map((m) => fmtYearMonth(m.yearMonth)), [months]);
    const k = report.kpis;

    // venda do período × mesmo período do ano anterior (só meses que existem nos dois lados)
    const yoy = useMemo(() => {
        const pairs = months.map((m) => ({ cur: m.soldValue, prev: prevMap.get(previousYearOf(m.yearMonth))?.soldValue })).filter((p) => p.prev != null);
        if (pairs.length === 0) return null;
        const cur = pairs.reduce((s, p) => s + p.cur, 0);
        const prev = pairs.reduce((s, p) => s + (p.prev as number), 0);
        return variationPct(cur, prev);
    }, [months, prevMap]);

    const average = useMemo(() => {
        if (months.length === 0) return null;
        const avg = (pick: (m: IndustryMonthlyRow) => number) => months.reduce((s, m) => s + pick(m), 0) / months.length;
        return {
            soldValue: avg((m) => m.soldValue),
            quantity: avg((m) => m.quantity),
            orders: avg((m) => m.orders),
            clients: avg((m) => m.clients),
            mix: avg((m) => m.mix),
            ticketAverage: avg((m) => m.ticketAverage),
        };
    }, [months]);

    /* ---- origem ---- */
    const origins = useMemo(() => {
        const totals = new Map<number, { name: string; total: number }>();
        report.byOrigin.forEach((o) => {
            const cur = totals.get(o.originId) ?? { name: o.originName, total: 0 };
            cur.total += o.soldValue;
            totals.set(o.originId, cur);
        });
        return [...totals.entries()].sort((a, b) => b[1].total - a[1].total).map(([id, v]) => ({ id, name: v.name }));
    }, [report.byOrigin]);

    const originSeries: Series[] = useMemo(
        () => origins.map((o, i) => ({ key: String(o.id), label: o.name, color: originColor(o.name, i) })),
        [origins]
    );

    function originValues(pick: (o: IndustryReportResponse["byOrigin"][number]) => number, missing: number | null): Record<string, (number | null)[]> {
        const result: Record<string, (number | null)[]> = {};
        originSeries.forEach((s) => {
            result[s.key] = months.map((m) => {
                const row = report.byOrigin.find((o) => o.yearMonth === m.yearMonth && String(o.originId) === s.key);
                return row ? pick(row) : missing;
            });
        });
        return result;
    }
    const stackedValues = (pick: (o: IndustryReportResponse["byOrigin"][number]) => number) => originValues(pick, 0) as Record<string, number[]>;

    /* ---- produtos ---- */
    const productColumns: TableColumn<IndustryProductRow>[] = [
        { key: "rank", header: "#", render: (_, i) => i + 1, className: "text-gray-400" },
        { key: "id", header: "ID", render: (r) => r.productId, sortValue: (r) => r.productId, className: "text-gray-400" },
        { key: "name", header: "Produto", render: (r) => <span className="font-medium">{r.productName}</span>, sortValue: (r) => r.productName },
        { key: "sold", header: "Venda Total", align: "right", render: (r) => fmtMoney(r.soldValue), sortValue: (r) => r.soldValue },
        { key: "share", header: "% Part.", align: "right", render: (r) => fmtPct(r.sharePct), sortValue: (r) => r.sharePct },
        { key: "cum", header: "% Acum.", align: "right", render: (r) => fmtPct(r.cumulativePct), sortValue: (r) => r.cumulativePct },
        { key: "abc", header: "ABC", align: "center", render: (r) => <AbcBadge value={r.abcClass} />, sortValue: (r) => r.abcClass },
        { key: "qty", header: "Unidades", align: "right", render: (r) => fmtInt(r.quantity), sortValue: (r) => r.quantity },
        { key: "clients", header: "Clientes", align: "right", render: (r) => fmtInt(r.clients), sortValue: (r) => r.clients },
        {
            key: "pen",
            header: "Penetração",
            align: "right",
            render: (r) => (k.clients > 0 ? fmtPct((r.clients / k.clients) * 100) : "—"),
            sortValue: (r) => r.clients,
        },
    ];
    const productsTotal = useMemo(
        () => ({ sold: report.topProducts.reduce((s, p) => s + p.soldValue, 0), qty: report.topProducts.reduce((s, p) => s + p.quantity, 0), share: report.topProducts.reduce((s, p) => s + p.sharePct, 0) }),
        [report.topProducts]
    );

    const clientColumns: TableColumn<IndustryClientRow>[] = [
        { key: "rank", header: "#", render: (_, i) => i + 1, className: "text-gray-400" },
        { key: "name", header: "Cliente", render: (r) => <span className="font-medium">{r.clientName}</span>, sortValue: (r) => r.clientName },
        { key: "seller", header: "Vendedor atual", render: (r) => r.sellerName ?? "—", sortValue: (r) => r.sellerName ?? "" },
        { key: "sold", header: "Venda Total", align: "right", render: (r) => fmtMoney(r.soldValue), sortValue: (r) => r.soldValue },
        { key: "share", header: "% Part.", align: "right", render: (r) => fmtPct(r.sharePct), sortValue: (r) => r.sharePct },
        { key: "cum", header: "% Acum.", align: "right", render: (r) => fmtPct(r.cumulativePct), sortValue: (r) => r.cumulativePct },
        { key: "qty", header: "Unidades", align: "right", render: (r) => fmtInt(r.quantity), sortValue: (r) => r.quantity },
        { key: "mix", header: "Mix", align: "right", render: (r) => fmtInt(r.mix), sortValue: (r) => r.mix },
    ];

    const monthColumns: TableColumn<IndustryMonthlyRow>[] = [
        { key: "m", header: "Mês/Ano", render: (r) => <span className="font-semibold text-gray-500">{fmtYearMonth(r.yearMonth)}</span> },
        { key: "sold", header: "Venda Total", align: "right", render: (r) => fmtMoney(r.soldValue) },
        {
            key: "mom",
            header: "vs mês ant.",
            align: "right",
            render: (r) => {
                const i = months.findIndex((m) => m.yearMonth === r.yearMonth);
                return <DeltaCell value={i > 0 ? variationPct(r.soldValue, months[i - 1].soldValue) : null} />;
            },
        },
        {
            key: "yoy",
            header: "vs ano ant.",
            align: "right",
            render: (r) => <DeltaCell value={variationPct(r.soldValue, prevMap.get(previousYearOf(r.yearMonth))?.soldValue)} />,
        },
        { key: "clients", header: "Clientes", align: "right", render: (r) => fmtInt(r.clients) },
        { key: "mix", header: "Mix Produtos", align: "right", render: (r) => fmtInt(r.mix) },
        { key: "qty", header: "Unidades", align: "right", render: (r) => fmtInt(r.quantity) },
        { key: "orders", header: "Pedidos", align: "right", render: (r) => fmtInt(r.orders) },
        { key: "ticket", header: "Ticket Médio", align: "right", render: (r) => fmtMoney(r.ticketAverage) },
    ];

    const flow = useMemo(() => [...report.clientFlow].sort((a, b) => a.yearMonth.localeCompare(b.yearMonth)), [report.clientFlow]);
    const flowLabels = flow.map((f) => fmtYearMonth(f.yearMonth));
    const flowSeries: Series[] = [
        { key: "retained", label: "Retidos (compraram no mês anterior e neste)", color: "#16b84f" },
        { key: "new", label: "Novos / reativados", color: "#33699c" },
        { key: "lost", label: "Perdidos (compraram no mês anterior e não neste)", color: "#e11d1d" },
    ];
    const flowValues = {
        retained: flow.map((f) => f.retained),
        new: flow.map((f) => f.newClients),
        lost: flow.map((f) => f.lost),
    };

    return (
        <>
            {/* 1. RESULTADO ------------------------------------------------- */}
            <section className="flex flex-col gap-6">
                <SubTopicos title="Resultado do período" valueTopic={1} />
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <KpiCard
                        label="Venda total"
                        value={fmtMoney(k.soldValue)}
                        accent="#1e2a78"
                        caption={<Delta value={yoy} suffix="vs mesmo período do ano anterior" />}
                    />
                    <KpiCard label="Unidades" value={fmtInt(k.quantity)} accent="#1e2a78" caption={`${fmtInt(k.orders)} pedidos`} />
                    <KpiCard
                        label="Clientes positivados"
                        value={fmtInt(k.clients)}
                        accent="#e11d1d"
                        caption={`de ${fmtInt(k.activeClients)} clientes ativos`}
                    />
                    <KpiCard
                        label="% Positivação"
                        value={fmtPct(k.positivationPct, 2)}
                        accent="#e11d1d"
                        caption={`${fmtInt(Math.max(k.activeClients - k.clients, 0))} ativos sem compra no período`}
                    />
                    <KpiCard label="Mix de produtos" value={fmtInt(k.mix)} caption="SKUs distintos vendidos" />
                    <KpiCard label="Ticket médio" value={fmtMoney(k.ticketAverage)} caption="Venda total ÷ pedidos" />
                    <KpiCard
                        label="Média mensal de venda"
                        value={average ? fmtMoney(average.soldValue) : "—"}
                        caption={`${fmtInt(months.length)} ${months.length === 1 ? "mês" : "meses"} no período`}
                    />
                    <KpiCard
                        label="Concentração Top 10 clientes"
                        value={fmtPct(report.concentration.top10Pct)}
                        caption={`Top 20: ${fmtPct(report.concentration.top20Pct)} · Top 50: ${fmtPct(report.concentration.top50Pct)}`}
                    />
                </div>
            </section>

            {/* 2. EVOLUÇÃO -------------------------------------------------- */}
            <section className="flex flex-col gap-6">
                <SubTopicos title="Evolução da venda total" valueTopic={2} />
                <ReportCard title="Venda total por mês" subtitle="Barra clara = mesmo mês do ano anterior (quando há histórico)">
                    <ColumnChart
                        data={months.map((m) => ({
                            label: fmtYearMonth(m.yearMonth),
                            value: m.soldValue,
                            compare: prevMap.get(previousYearOf(m.yearMonth))?.soldValue ?? null,
                        }))}
                        formatValue={fmtMoneyCompact}
                        formatFull={fmtMoney}
                        color={NAVY}
                        mainLabel="Período filtrado"
                    />
                </ReportCard>
                <ReportCard title="Geral" subtitle="Média = média dos meses · Total = valores distintos no período (clientes e mix não somam)">
                    <SortableTable
                        columns={monthColumns}
                        rows={months}
                        rowKey={(r) => r.yearMonth}
                        footer={
                            <>
                                {average && (
                                    <tr className="text-gray-500">
                                        <td className="px-2 py-1.5">Média</td>
                                        <td className="px-2 py-1.5 text-right">{fmtMoney(average.soldValue)}</td>
                                        <td colSpan={2} />
                                        <td className="px-2 py-1.5 text-right">{fmtInt(average.clients)}</td>
                                        <td className="px-2 py-1.5 text-right">{fmtInt(average.mix)}</td>
                                        <td className="px-2 py-1.5 text-right">{fmtInt(average.quantity)}</td>
                                        <td className="px-2 py-1.5 text-right">{fmtInt(average.orders)}</td>
                                        <td className="px-2 py-1.5 text-right">{fmtMoney(average.ticketAverage)}</td>
                                    </tr>
                                )}
                                <tr>
                                    <td className="px-2 py-1.5">Total</td>
                                    <td className="px-2 py-1.5 text-right">{fmtMoney(k.soldValue)}</td>
                                    <td className="px-2 py-1.5 text-right" colSpan={2}>
                                        <DeltaCell value={yoy} />
                                    </td>
                                    <td className="px-2 py-1.5 text-right">{fmtInt(k.clients)}</td>
                                    <td className="px-2 py-1.5 text-right">{fmtInt(k.mix)}</td>
                                    <td className="px-2 py-1.5 text-right">{fmtInt(k.quantity)}</td>
                                    <td className="px-2 py-1.5 text-right">{fmtInt(k.orders)}</td>
                                    <td className="px-2 py-1.5 text-right">{fmtMoney(k.ticketAverage)}</td>
                                </tr>
                            </>
                        }
                    />
                </ReportCard>
            </section>

            {/* 3. ORIGEM ---------------------------------------------------- */}
            <section className="flex flex-col gap-6">
                <SubTopicos title="Análise por origem do pedido" valueTopic={3} />
                {originSeries.length === 0 ? (
                    <EmptyChart />
                ) : (
                    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                        <ReportCard title="Venda total por origem">
                            <StackedColumnChart categories={labels} series={originSeries} values={stackedValues((o) => o.soldValue)} formatValue={fmtMoneyCompact} />
                        </ReportCard>
                        <ReportCard title="Clientes por origem" subtitle="Um cliente que compra por mais de uma origem conta em cada uma">
                            <StackedColumnChart categories={labels} series={originSeries} values={stackedValues((o) => o.clients)} formatValue={fmtIntCompact} defaultMode="pct" />
                        </ReportCard>
                        <ReportCard title="Produtos (mix) por origem" subtitle="SKUs distintos vendidos em cada origem">
                            <StackedColumnChart categories={labels} series={originSeries} values={stackedValues((o) => o.mix)} formatValue={fmtIntCompact} defaultMode="pct" />
                        </ReportCard>
                        <ReportCard title="Pedidos por origem">
                            <StackedColumnChart categories={labels} series={originSeries} values={stackedValues((o) => o.orders)} formatValue={fmtIntCompact} defaultMode="pct" />
                        </ReportCard>
                        <ReportCard title="Ticket médio por origem" subtitle="Venda ÷ pedidos — passe o mouse para ver os valores">
                            <MultiLineChart categories={labels} series={originSeries} values={originValues((o) => o.ticketAverage, null)} formatValue={fmtMoneyCompact} />
                        </ReportCard>
                        <ReportCard title="SKUs por cliente, por origem" subtitle="Média de produtos distintos por cliente positivado">
                            <MultiLineChart categories={labels} series={originSeries} values={originValues((o) => o.skuPerClient, null)} formatValue={(v) => fmtDec(v, 1)} />
                        </ReportCard>
                    </div>
                )}
            </section>

            {/* 4. PRODUTOS -------------------------------------------------- */}
            <section className="flex flex-col gap-6">
                <SubTopicos title="Ranking de produtos e curva ABC" valueTopic={4} />
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {report.abcSummary.map((a) => (
                        <div key={a.abcClass} className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm font-poppins">
                            <AbcBadge value={a.abcClass} />
                            <div className="flex flex-col">
                                <span className="text-lg font-semibold text-other-secondaryBlue">{fmtPct(a.sharePct)} da venda</span>
                                <span className="text-xs text-gray-500">
                                    {fmtInt(a.skuCount)} SKUs · {fmtMoney(a.soldValue)}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
                <ReportCard title="Top 50 produtos" subtitle="Curva A = até 80% da venda acumulada · B = até 95% · C = restante. Clique no cabeçalho para ordenar.">
                    <SortableTable
                        columns={productColumns}
                        rows={report.topProducts}
                        rowKey={(r) => r.productId}
                        maxHeight={520}
                        footer={
                            <tr>
                                <td colSpan={3} className="px-2 py-1.5">
                                    Total do ranking
                                </td>
                                <td className="px-2 py-1.5 text-right">{fmtMoney(productsTotal.sold)}</td>
                                <td className="px-2 py-1.5 text-right">{fmtPct(productsTotal.share)}</td>
                                <td colSpan={2} />
                                <td className="px-2 py-1.5 text-right">{fmtInt(productsTotal.qty)}</td>
                                <td colSpan={2} />
                            </tr>
                        }
                    />
                </ReportCard>
            </section>

            {/* 5. POSITIVAÇÃO ----------------------------------------------- */}
            <section className="flex flex-col gap-6">
                <SubTopicos title="Positivação e movimento da carteira" valueTopic={5} />
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                    <ReportCard title="Positivação de clientes" subtitle="Clientes ativos × positivados × positivação total">
                        <PositivationChart
                            data={months.map((m) => ({
                                label: fmtYearMonth(m.yearMonth),
                                activeClients: m.activeClients,
                                clients: m.clients,
                                clientsAll: m.clientsAllManufacturers,
                            }))}
                        />
                    </ReportCard>
                    <ReportCard title="Retenção, novos e perdidos" subtitle="Comparação de cada mês com o mês imediatamente anterior">
                        {flow.length === 0 ? (
                            <EmptyChart message="São necessários ao menos 2 meses no período" />
                        ) : (
                            <MultiLineChart categories={flowLabels} series={flowSeries} values={flowValues} formatValue={fmtInt} />
                        )}
                    </ReportCard>
                </div>
            </section>

            {/* 6. CLIENTES -------------------------------------------------- */}
            <section className="flex flex-col gap-6">
                <SubTopicos title="Maiores clientes e concentração" valueTopic={6} />
                <ReportCard
                    title="Top 20 clientes"
                    subtitle={`Os 10 maiores respondem por ${fmtPct(report.concentration.top10Pct)} da venda · 20 maiores: ${fmtPct(report.concentration.top20Pct)} · 50 maiores: ${fmtPct(report.concentration.top50Pct)}`}
                >
                    <SortableTable columns={clientColumns} rows={report.topClients} rowKey={(r) => r.clientId} maxHeight={520} />
                </ReportCard>
            </section>

            {/* 7. EQUIPE COMERCIAL ------------------------------------------ */}
            <section className="flex flex-col gap-6">
                <SubTopicos title="Equipe comercial (supervisor e vendedor atuais)" valueTopic={7} />
                <ReportCard title="Por supervisor" subtitle="Carteira ativa e positivação pela estrutura comercial atual do cliente">
                    <SortableTable columns={breakdownColumns("Supervisor", { active: true })} rows={report.bySupervisor} rowKey={(r) => r.id} maxHeight={420} />
                </ReportCard>
                <ReportCard title="Top 30 vendedores" subtitle="“Ativos s/ compra” = oportunidade: clientes ativos da carteira que não compraram no período">
                    <SortableTable columns={breakdownColumns("Vendedor", { active: true, parent: true })} rows={report.bySeller} rowKey={(r) => r.id} maxHeight={520} />
                </ReportCard>
            </section>

            {/* 8. MERCADO --------------------------------------------------- */}
            <section className="flex flex-col gap-6">
                <SubTopicos title="Mercado: linha, categoria e bandeira" valueTopic={8} />
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                    <ReportCard title="Venda por linha de produto">
                        <HorizontalBars
                            data={report.byLine.slice(0, 10).map((l) => ({ label: l.name, value: l.soldValue, caption: fmtPct(l.sharePct, 0) }))}
                            formatValue={fmtMoneyCompact}
                        />
                    </ReportCard>
                    <ReportCard title="Venda por categoria do cliente">
                        <HorizontalBars
                            data={report.byCategory.slice(0, 10).map((l) => ({ label: l.name, value: l.soldValue, caption: fmtPct(l.sharePct, 0) }))}
                            formatValue={fmtMoneyCompact}
                            color="#f5921e"
                        />
                    </ReportCard>
                </div>
                <ReportCard title="Detalhe por linha de produto">
                    <SortableTable columns={breakdownColumns("Linha")} rows={report.byLine} rowKey={(r) => r.id} maxHeight={360} />
                </ReportCard>
                <ReportCard title="Detalhe por categoria do cliente">
                    <SortableTable columns={breakdownColumns("Categoria")} rows={report.byCategory} rowKey={(r) => r.id} maxHeight={360} />
                </ReportCard>
                <ReportCard title="Top 15 bandeiras (redes)">
                    <SortableTable columns={breakdownColumns("Bandeira")} rows={report.byBanner} rowKey={(r) => r.id} maxHeight={420} />
                </ReportCard>
            </section>
        </>
    );
};

/* -------------------------------------------------------------------------- */
/* Aba                                                                         */
/* -------------------------------------------------------------------------- */

const IndustryReportTab: React.FC = () => {
    const [draft, setDraft] = useState<IndustryFilterDraft>(() => defaultIndustryDraft());
    const [applied, setApplied] = useState<IndustryReportFilter | null>(null);
    const [appliedDraft, setAppliedDraft] = useState<IndustryFilterDraft | null>(null);

    const { lookups, loading: loadingLookups, error: lookupsError } = useIndustryLookups();
    const { report, loading, error, setError } = useIndustryReport(applied);

    useEffect(() => {
        if (!error) return;
        const timer = setTimeout(() => setError(""), 8000);
        return () => clearTimeout(timer);
    }, [error, setError]);

    function handleApply() {
        setApplied(draftToFilter(draft));
        setAppliedDraft(draft);
    }

    function handleExport() {
        if (!report || !appliedDraft) return;
        exportIndustryReportToExcel(report, describeFilter(appliedDraft, lookups));
    }

    return (
        <>
            <IndustryFilters
                lookups={lookups}
                loadingLookups={loadingLookups}
                value={draft}
                onChange={setDraft}
                onApply={handleApply}
                applying={loading}
            />

            {(error || lookupsError) && (
                <div className="rounded-lg bg-red-100 px-4 py-2 text-sm text-red-700">{error || lookupsError}</div>
            )}

            {!applied && !loading && (
                <div className="flex h-48 items-center justify-center rounded-2xl bg-white text-sm text-gray-400 shadow-sm">
                    Selecione o fabricante (e demais filtros) e clique em “Aplicar filtros” para gerar o relatório.
                </div>
            )}

            {loading && (
                <div className="flex flex-col gap-4">
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        {Array.from({ length: 8 }, (_, i) => (
                            <SkeletonBlock key={i} className="h-24" />
                        ))}
                    </div>
                    <SkeletonBlock className="h-72" />
                    <SkeletonBlock className="h-72" />
                </div>
            )}

            {!loading && report && (
                <>
                    <div className="flex items-center justify-between gap-4">
                        <span className="text-sm text-gray-500">
                            {appliedDraft && `${dayjs(appliedDraft.startDate).format("DD/MM/YYYY")} a ${dayjs(appliedDraft.endDate).format("DD/MM/YYYY")}`}
                        </span>
                        <Button label="Exportar Excel" icon={<FiDownload />} variant="primario" onClick={handleExport} />
                    </div>
                    <ReportBody report={report} />
                </>
            )}
        </>
    );
};

export default IndustryReportTab;
