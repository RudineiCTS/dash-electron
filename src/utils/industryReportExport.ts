import dayjs from "dayjs";
import { IndustryBreakdownRow, IndustryReportResponse } from "../interfaces/IndustryReport";
import { downloadExcelMultiSheet, ExcelSheet } from "./excelExport";
import { fmtYearMonth, previousYearOf, variationPct } from "./industryFormat";

type Cell = string | number | null;

const round = (v: number | null | undefined, digits = 2): number | null => (v == null ? null : Number(v.toFixed(digits)));

function breakdownSheet(name: string, nameHeader: string, rows: IndustryBreakdownRow[], extra: { parent?: boolean; active?: boolean } = {}): ExcelSheet {
    const header: Cell[] = [
        nameHeader,
        ...(extra.parent ? ["Supervisor"] : []),
        "Venda Total",
        "% Participação",
        "Unidades",
        "Pedidos",
        "Clientes",
        "Mix",
        "Ticket Médio",
        ...(extra.active ? ["Clientes Ativos", "% Positivação", "Ativos sem compra"] : []),
    ];
    const body: Cell[][] = rows.map((r) => [
        r.name,
        ...(extra.parent ? [r.parentName ?? null] : []),
        round(r.soldValue),
        round(r.sharePct),
        r.quantity,
        r.orders,
        r.clients,
        r.mix,
        round(r.ticketAverage),
        ...(extra.active
            ? [r.activeClients ?? null, round(r.positivationPct), r.activeClients != null ? Math.max(r.activeClients - r.clients, 0) : null]
            : []),
    ]);
    return { name, rows: [header, ...body] };
}

/** Exporta o relatório completo (uma aba por quadro). `filterRows` descreve os filtros aplicados. */
export function exportIndustryReportToExcel(report: IndustryReportResponse, filterRows: Cell[][]) {
    const prev = new Map(report.previousYear.map((p) => [p.yearMonth, p]));
    const k = report.kpis;

    const resumo: Cell[][] = [
        ["Sell-Out Indústria"],
        ["Gerado em", dayjs().format("DD/MM/YYYY HH:mm")],
        [],
        ["Filtros aplicados"],
        ...filterRows,
        [],
        ["Indicador", "Valor"],
        ["Venda Total (R$)", round(k.soldValue)],
        ["Unidades", k.quantity],
        ["Pedidos", k.orders],
        ["Clientes positivados", k.clients],
        ["Mix de produtos (SKUs)", k.mix],
        ["Ticket médio (R$)", round(k.ticketAverage)],
        ["Clientes ativos (carteira)", k.activeClients],
        ["% Positivação", round(k.positivationPct)],
        ["Concentração Top 10 clientes (%)", round(report.concentration.top10Pct)],
        ["Concentração Top 20 clientes (%)", round(report.concentration.top20Pct)],
        ["Concentração Top 50 clientes (%)", round(report.concentration.top50Pct)],
    ];

    const monthly: Cell[][] = [
        ["Mês/Ano", "Venda Total", "Venda mesmo mês ano anterior", "Var. vs ano anterior (%)", "Unidades", "Pedidos", "Clientes", "Mix", "Ticket Médio", "Clientes Ativos", "Positivação Total"],
        ...report.monthly.map((m, i) => {
            const p = prev.get(previousYearOf(m.yearMonth));
            return [
                fmtYearMonth(m.yearMonth),
                round(m.soldValue),
                p ? round(p.soldValue) : null,
                p ? round(variationPct(m.soldValue, p.soldValue)) : null,
                m.quantity,
                m.orders,
                m.clients,
                m.mix,
                round(m.ticketAverage),
                m.activeClients,
                m.clientsAllManufacturers,
            ] as Cell[];
        }),
    ];

    const origem: Cell[][] = [
        ["Mês/Ano", "Origem", "Venda Total", "Pedidos", "Clientes", "Mix", "Ticket Médio", "SKU por Cliente"],
        ...report.byOrigin.map((o) => [
            fmtYearMonth(o.yearMonth),
            o.originName,
            round(o.soldValue),
            o.orders,
            o.clients,
            o.mix,
            round(o.ticketAverage),
            round(o.skuPerClient),
        ] as Cell[]),
    ];

    const produtos: Cell[][] = [
        ["#", "ID Produto", "Produto", "Venda Total", "% Participação", "% Acumulado", "Curva ABC", "Unidades", "Clientes"],
        ...report.topProducts.map((p, i) => [
            i + 1,
            p.productId,
            p.productName,
            round(p.soldValue),
            round(p.sharePct),
            round(p.cumulativePct),
            p.abcClass,
            p.quantity,
            p.clients,
        ] as Cell[]),
    ];

    const abc: Cell[][] = [
        ["Curva", "Qtd. SKUs", "Venda Total", "% da venda"],
        ...report.abcSummary.map((a) => [a.abcClass, a.skuCount, round(a.soldValue), round(a.sharePct)] as Cell[]),
    ];

    const clientes: Cell[][] = [
        ["#", "ID Cliente", "Cliente", "Vendedor atual", "Venda Total", "% Participação", "% Acumulado", "Unidades", "Mix"],
        ...report.topClients.map((c, i) => [
            i + 1,
            c.clientId,
            c.clientName,
            c.sellerName ?? null,
            round(c.soldValue),
            round(c.sharePct),
            round(c.cumulativePct),
            c.quantity,
            c.mix,
        ] as Cell[]),
    ];

    const fluxo: Cell[][] = [
        ["Mês/Ano", "Retidos", "Novos", "Perdidos"],
        ...report.clientFlow.map((f) => [fmtYearMonth(f.yearMonth), f.retained, f.newClients, f.lost] as Cell[]),
    ];

    downloadExcelMultiSheet(
        [
            { name: "Resumo", rows: resumo },
            { name: "Evolução mensal", rows: monthly },
            { name: "Por origem", rows: origem },
            { name: "Top produtos", rows: produtos },
            { name: "Curva ABC", rows: abc },
            { name: "Top clientes", rows: clientes },
            { name: "Fluxo de clientes", rows: fluxo },
            breakdownSheet("Linhas", "Linha de produto", report.byLine),
            breakdownSheet("Supervisores", "Supervisor", report.bySupervisor, { active: true }),
            breakdownSheet("Vendedores", "Vendedor", report.bySeller, { active: true, parent: true }),
            breakdownSheet("Categorias", "Categoria do cliente", report.byCategory),
            breakdownSheet("Bandeiras", "Bandeira", report.byBanner),
        ],
        `sell-out-industria-${dayjs().format("YYYYMMDD-HHmm")}.xlsx`
    );
}
