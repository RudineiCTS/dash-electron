/**
 * Contrato do relatório "Sell-Out Indústria" (Relatório Avançado).
 * Espelha os DTOs de ApiCampaignDash (IndustryReport*Dto) — JSON em camelCase.
 *
 * Definições:
 *  - Venda Total      = SUM(tblConsolidacaoVendas.Total)
 *  - Clientes         = COUNT(DISTINCT IDPessoaCliente) (positivação)
 *  - Mix              = COUNT(DISTINCT IDProduto)
 *  - Pedidos          = COUNT(DISTINCT IDPedido)
 *  - Ticket Médio     = Venda Total / Pedidos
 *  - Clientes Ativos  = clientes ativos em uvwClienteOutrasInformacoes (carteira atual)
 *  - Positivação Total= clientes que compraram QUALQUER fabricante no mês (ignora filtro de fabricante/linha/produto)
 *  - SKU por Cliente  = Mix de produtos do cliente (média por cliente positivado)
 */

export type IndustryDateType = 'dataFaturamento' | 'dataPedido';

export interface IndustryReportFilter {
    startDate: string;            // yyyy-MM-dd
    endDate: string;              // yyyy-MM-dd
    tipoData: IndustryDateType;
    idManufacturer: number[];
    productLine: number[];
    products: number[];
    origins: number[];
    operations: number[];
    supervisors: number[];        // supervisor ATUAL do cliente
    sellers: number[];            // vendedor ATUAL do cliente
    banners: number[];            // bandeira do cliente
    categories: number[];         // categoria do cliente
    associations: number[];       // associação do cliente
    clients: number[];
}

export interface IndustryKpis {
    soldValue: number;
    quantity: number;
    orders: number;
    clients: number;
    mix: number;
    ticketAverage: number;
    activeClients: number;
    /** clients / activeClients * 100 */
    positivationPct: number;
}

export interface IndustryMonthlyRow {
    yearMonth: string;            // yyyy-MM
    soldValue: number;
    quantity: number;
    orders: number;
    clients: number;
    mix: number;
    ticketAverage: number;
    activeClients: number;
    /** Positivação Total: clientes que compraram qualquer fabricante no mês */
    clientsAllManufacturers: number;
}

/** Mesmo mês do ano anterior; yearMonth vem com o ANO ANTERIOR (ex.: filtro 2026-02 → 2025-02). */
export interface IndustryPreviousYearRow {
    yearMonth: string;
    soldValue: number;
    clients: number;
}

export interface IndustryOriginMonthlyRow {
    yearMonth: string;
    originId: number;
    originName: string;
    soldValue: number;
    orders: number;
    clients: number;
    mix: number;
    ticketAverage: number;
    /** média de SKUs distintos por cliente positivado na origem */
    skuPerClient: number;
}

export interface IndustryProductRow {
    productId: number;
    productName: string;
    soldValue: number;
    quantity: number;
    clients: number;
    sharePct: number;
    cumulativePct: number;
    abcClass: 'A' | 'B' | 'C';
}

export interface IndustryAbcSummaryRow {
    abcClass: 'A' | 'B' | 'C';
    skuCount: number;
    soldValue: number;
    sharePct: number;
}

/** Linha genérica de quebra por dimensão (linha, supervisor, vendedor, categoria, bandeira). */
export interface IndustryBreakdownRow {
    id: number;
    name: string;
    /** nome do supervisor — preenchido só em bySeller */
    parentName?: string | null;
    soldValue: number;
    quantity: number;
    orders: number;
    clients: number;
    mix: number;
    ticketAverage: number;
    sharePct: number;
    /** carteira ativa da dimensão — preenchido em bySupervisor / bySeller */
    activeClients?: number | null;
    positivationPct?: number | null;
}

export interface IndustryClientRow {
    clientId: number;
    clientName: string;
    sellerName?: string | null;
    soldValue: number;
    quantity: number;
    mix: number;
    sharePct: number;
    cumulativePct: number;
}

export interface IndustryConcentration {
    top10Pct: number;
    top20Pct: number;
    top50Pct: number;
}

/** Movimento da base de clientes mês a mês (vs. mês imediatamente anterior). */
export interface IndustryClientFlowRow {
    yearMonth: string;
    retained: number;     // compraram no mês anterior e neste
    newClients: number;   // compraram neste mês e não no anterior
    lost: number;         // compraram no mês anterior e não neste
}

export interface IndustryReportResponse {
    kpis: IndustryKpis;
    monthly: IndustryMonthlyRow[];
    previousYear: IndustryPreviousYearRow[];
    byOrigin: IndustryOriginMonthlyRow[];
    topProducts: IndustryProductRow[];     // top 50 por Venda Total
    abcSummary: IndustryAbcSummaryRow[];
    byLine: IndustryBreakdownRow[];
    bySupervisor: IndustryBreakdownRow[];
    bySeller: IndustryBreakdownRow[];      // top 30
    byCategory: IndustryBreakdownRow[];
    byBanner: IndustryBreakdownRow[];      // top 15
    topClients: IndustryClientRow[];       // top 20
    concentration: IndustryConcentration;
    clientFlow: IndustryClientFlowRow[];
}

export interface IndustryLookupItem {
    id: number;
    name: string;
}

export interface IndustryLookups {
    manufacturers: IndustryLookupItem[];
    productLines: IndustryLookupItem[];
    origins: IndustryLookupItem[];
    operations: IndustryLookupItem[];
    supervisors: IndustryLookupItem[];
    sellers: IndustryLookupItem[];
    categories: IndustryLookupItem[];
    associations: IndustryLookupItem[];
    banners: IndustryLookupItem[];
}
