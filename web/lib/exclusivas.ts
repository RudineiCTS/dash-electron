import { isAxiosError } from 'axios'
import { api } from '@shared/services/api'

/** Totais de uma indústria no mês (GET /api/exclusivas/resumo). */
export interface ExclusivaResumo {
  industria: string | null
  operadores: number
  clientes: number
  /** Clientes distintos positivados no mês. */
  positivados: number
  /** Clientes com pedido digitado e ainda não faturado que vão positivar (e ainda não estão nos positivados). */
  aPositivar: number
  /** Prêmio da indústria no mês pelas faixas de premiação (positivados x valor da faixa). 0 = sem faixa de valor por cliente. */
  valorPremio: number
  totalVenda: number
  /** Positivados por canal (somam `positivados`). */
  positivadosTelevendas?: number
  positivadosBees?: number
  /** Venda líquida por canal (somam `totalVenda`). */
  totalVendaTelevendas?: number
  totalVendaBees?: number
  /** Parte que veio de lançamentos manuais (já incluída nos totais e no lado televendas). */
  positivadosManual?: number
  totalVendaManual?: number
  geradoEm: string | null
}

/** Resultado de um cliente por indústria e operador (GET /api/exclusivas/clientes). */
export interface ExclusivaCliente {
  industria: string | null
  digitador: string | null
  idPessoaTelevendas: number | null
  idPessoaCliente: number | null
  razaoSocial: string | null
  pedidos: number
  venda: number
  devolucao: number
  totalVenda: number
  primeiraCompra: string | null
  ultimaCompra: string | null
  positivou: boolean
  /** Este operador não positivou, mas outro operador da mesma indústria já tinha positivado o cliente. */
  positivadoPorOutro: boolean
  /** Canal do pedido que positivou (TELEVENDAS ou BEES); null se este operador não positivou. */
  canalPositivacao?: 'TELEVENDAS' | 'BEES' | 'MANUAL' | null
  /** Parte da venda líquida que veio do BEES. */
  totalVendaBees?: number
}

/** Carteira de uma indústria exclusiva no mês (GET /api/exclusivas/carteira/resumo). */
export interface CarteiraResumo {
  industria: string | null
  carteira: number
  positivados: number
  /** Clientes da carteira que ainda não positivaram. */
  pendentes: number
  /** Clientes na lista de exclusão (flag Contem = N): não são carteira e não contam como não positivados. */
  foraDaPositivacao: number
}

export type SituacaoCarteira = 'todos' | 'positivados' | 'pendentes' | 'fora'

/** Cliente da carteira (GET /api/exclusivas/carteira/clientes). */
export interface CarteiraCliente {
  idPessoaCliente: number
  nomeCliente: string | null
  positivou: boolean
  /** Está na lista de exclusão (flag Contem = N): não faz parte da carteira. */
  foraDaPositivacao: boolean
  /** Operador que positivou (vazio se ainda não positivou). */
  digitador: string | null
  pedidos: number
  totalVenda: number
  primeiraCompra: string | null
  /** Vendas do cliente nos últimos 3 meses (pedidos faturados e com devolução parcial, de qualquer operador). */
  vendas3Meses: number
}

export interface CarteiraPagina {
  total: number
  pagina: number
  tamanho: number
  itens: CarteiraCliente[]
}

/** `idPessoaTelevendas`: só as indústrias dessa pessoa; `null` = todas (gestor). */
export async function getCarteiraResumo(
  referencia: string,
  idPessoaTelevendas: number | null,
  signal?: AbortSignal,
): Promise<CarteiraResumo[]> {
  const response = await api.get<CarteiraResumo[]>('exclusivas/carteira/resumo', {
    params: { referencia, ...(idPessoaTelevendas ? { idPessoaTelevendas } : {}) },
    signal,
  })
  return response.data
}

export async function getCarteiraClientes(
  params: {
    referencia: string
    industria: string
    situacao: SituacaoCarteira
    busca: string
    pagina: number
    tamanho: number
    idPessoaTelevendas: number | null
    /** Coluna: cliente, situacao, operador, pedidos, venda, primeira ou vendas3m (a ordenação é feita no servidor). */
    ordenar?: string
    direcao?: 'asc' | 'desc'
  },
  signal?: AbortSignal,
): Promise<CarteiraPagina> {
  const { idPessoaTelevendas, busca, ...resto } = params
  const response = await api.get<CarteiraPagina>('exclusivas/carteira/clientes', {
    params: { ...resto, ...(busca.trim() ? { busca: busca.trim() } : {}), ...(idPessoaTelevendas ? { idPessoaTelevendas } : {}) },
    signal,
  })
  return response.data
}

/** Indústria exclusiva sem carteira, com a base de oportunidades (GET /api/exclusivas/oportunidades/resumo). */
export interface OportunidadeResumo {
  industria: string | null
  clientes: number
  maiorValor: number
  menorValor: number
  geradoEm: string | null
}

/** Cliente da base de oportunidades: quem mais comprou a indústria em 6 meses e ainda não positivou no mês. */
export interface OportunidadeCliente {
  posicao: number
  idPessoaCliente: number
  nomeCliente: string | null
  valor6Meses: number
  pedidos6Meses: number
  /** Em quantos dos últimos 6 meses comprou. */
  mesesComCompra: number
  ultimaCompra: string | null
  diasSemComprar: number | null
  ticketMedio: number
  telefone: string | null
  telefone2: string | null
}

export async function getOportunidadesResumo(idPessoaTelevendas: number | null, signal?: AbortSignal): Promise<OportunidadeResumo[]> {
  const response = await api.get<OportunidadeResumo[]>('exclusivas/oportunidades/resumo', {
    params: idPessoaTelevendas ? { idPessoaTelevendas } : {},
    signal,
  })
  return response.data
}

export async function getOportunidadesClientes(industria: string, idPessoaTelevendas: number | null, signal?: AbortSignal): Promise<OportunidadeCliente[]> {
  const response = await api.get<OportunidadeCliente[]>('exclusivas/oportunidades/clientes', {
    params: { industria, ...(idPessoaTelevendas ? { idPessoaTelevendas } : {}) },
    signal,
  })
  return response.data
}

/** Um pré-pedido do cliente no mês (GET /api/exclusivas/pedidos). */
export interface ExclusivaPedido {
  industria: string | null
  digitador: string | null
  idPrePedido: number | null
  /** Pedidos do pré-pedido, separados por vírgula. */
  idPedido: string | null
  venda: number
  devolucao: number
  totalVenda: number
  dataFaturamento: string | null
  /** Este pré-pedido foi o que positivou o cliente no mês. */
  positivou: boolean
  /** TELEVENDAS (pré-pedido), BEES (pedido sem pré-pedido) ou MANUAL (lançamento manual). */
  canal?: 'TELEVENDAS' | 'BEES' | 'MANUAL'
}

export async function getExclusivasPedidos(
  referencia: string,
  idPessoaCliente: number,
  industria: string | null,
  idPessoaTelevendas: number | null,
  signal?: AbortSignal,
): Promise<ExclusivaPedido[]> {
  const response = await api.get<ExclusivaPedido[]>('exclusivas/pedidos', {
    params: {
      referencia,
      idPessoaCliente,
      ...(industria ? { industria } : {}),
      ...(idPessoaTelevendas ? { idPessoaTelevendas } : {}),
    },
    signal,
  })
  return response.data
}

/**
 * `referencia`: qualquer dia do mês, em YYYY-MM-DD.
 * `idPessoaTelevendas`: só os resultados dessa pessoa; `null` = de todos (visão do gestor).
 */
export async function getExclusivasResumo(
  referencia: string,
  idPessoaTelevendas: number | null,
  signal?: AbortSignal,
): Promise<ExclusivaResumo[]> {
  const response = await api.get<ExclusivaResumo[]>('exclusivas/resumo', {
    params: { referencia, ...(idPessoaTelevendas ? { idPessoaTelevendas } : {}) },
    signal,
  })
  return response.data
}

export async function getExclusivasClientes(
  referencia: string,
  idPessoaTelevendas: number | null,
  signal?: AbortSignal,
): Promise<ExclusivaCliente[]> {
  const response = await api.get<ExclusivaCliente[]>('exclusivas/clientes', {
    params: { referencia, ...(idPessoaTelevendas ? { idPessoaTelevendas } : {}) },
    signal,
  })
  return response.data
}

/** Lançamento manual: pedido e cliente que contam no resultado de uma indústria (GET /api/exclusivas/lancamentos). */
export interface ExclusivaLancamento {
  id: number
  dataReferencia: string
  industria: string
  idPessoaTelevendas: number
  digitador: string | null
  idPessoaCliente: number
  razaoSocial: string | null
  idPedido: string
  venda: number
  devolucao: number
  totalVenda: number
  dataFaturamento: string
  observacao: string | null
  dataCadastro: string | null
  /** false quando a carga diária passou a trazer o mesmo pedido (deixa de contar para não somar duas vezes). */
  contando: boolean
  /** Foi este lançamento que positivou o cliente na indústria no mês. */
  positivou: boolean
}

export interface ExclusivaLancamentoNovo {
  referencia: string
  industria: string
  idPessoaTelevendas: number
  idPessoaCliente: number
  idPedido: string
  venda: number
  devolucao: number
  dataFaturamento: string
  observacao: string | null
}

export interface OperadorIndustria {
  idPessoaTelevendas: number
  digitador: string | null
}

/** Mensagem da API: 422 vem como { erro, detalhes }. */
function erroDaApi(e: unknown, padrao: string): Error {
  if (isAxiosError(e)) {
    const dados = e.response?.data as { erro?: string; detalhes?: string[] } | undefined
    if (dados?.erro) return new Error(dados.detalhes?.length ? `${dados.erro} ${dados.detalhes.join(' ')}` : dados.erro)
  }
  return new Error(padrao)
}

export async function getLancamentos(referencia: string, industria: string, signal?: AbortSignal): Promise<ExclusivaLancamento[]> {
  const response = await api.get<ExclusivaLancamento[]>('exclusivas/lancamentos', { params: { referencia, industria }, signal })
  return response.data
}

export async function getOperadoresIndustria(referencia: string, industria: string, signal?: AbortSignal): Promise<OperadorIndustria[]> {
  const response = await api.get<OperadorIndustria[]>('exclusivas/lancamentos/operadores', { params: { referencia, industria }, signal })
  return response.data
}

/** Nome do cliente pelo código; null se não existe. */
export async function getNomeCliente(idPessoaCliente: number): Promise<string | null> {
  try {
    const response = await api.get<{ nome: string }>(`exclusivas/lancamentos/cliente/${idPessoaCliente}`)
    return response.data.nome
  } catch (e) {
    if (isAxiosError(e) && e.response?.status === 404) return null
    throw erroDaApi(e, 'Erro ao buscar o cliente.')
  }
}

export async function incluirLancamento(dto: ExclusivaLancamentoNovo): Promise<ExclusivaLancamento> {
  try {
    const response = await api.post<ExclusivaLancamento>('exclusivas/lancamentos', dto)
    return response.data
  } catch (e) {
    throw erroDaApi(e, 'Erro ao salvar o lançamento.')
  }
}

export async function excluirLancamento(id: number): Promise<void> {
  try {
    await api.delete(`exclusivas/lancamentos/${id}`)
  } catch (e) {
    throw erroDaApi(e, 'Erro ao excluir o lançamento.')
  }
}
