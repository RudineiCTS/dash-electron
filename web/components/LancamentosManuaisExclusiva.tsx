import { FormEvent, useEffect, useState } from 'react'
import dayjs from 'dayjs'
import { Plus, Trash2, X } from 'lucide-react'
import { ErrorState } from './StateViews'
import {
  excluirLancamento,
  getLancamentos,
  getNomeCliente,
  getOperadoresIndustria,
  incluirLancamento,
} from '../lib/exclusivas'
import { formatCurrency } from '../lib/format'
import { useApiResource } from '../lib/useApiResource'

const campo = 'h-9 rounded-md border border-github-border bg-github-bg-card px-2.5 text-sm text-github-text'
const rotulo = 'flex flex-col gap-1 text-xs font-medium text-github-text-muted'

/** "1.234,56" ou "1234.56" -> 1234.56 */
function numero(texto: string) {
  const limpo = texto.trim().replace(/\s/g, '')
  const normal = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo
  const n = Number(normal)
  return Number.isFinite(n) ? n : NaN
}

interface LancamentosManuaisExclusivaProps {
  /** 1º dia do mês, YYYY-MM-DD. */
  referencia: string
  /** Indústria como vem da API (ex.: "POSITIVAÇÃO HALEON"). */
  industria: string
  /** Nome para exibir. */
  titulo: string
  onFechar: () => void
  /** Depois de incluir ou excluir: recarrega cards e clientes. */
  onAlterado: () => void
}

/**
 * Pedido e cliente lançados à mão para contar no resultado de uma indústria exclusiva no mês.
 * O lançamento entra como canal MANUAL: soma na venda e positiva o cliente se ele ainda não estava positivado.
 */
export function LancamentosManuaisExclusiva({ referencia, industria, titulo, onFechar, onAlterado }: LancamentosManuaisExclusivaProps) {
  const lancamentos = useApiResource((signal) => getLancamentos(referencia, industria, signal), [referencia, industria])
  const operadores = useApiResource((signal) => getOperadoresIndustria(referencia, industria, signal), [referencia, industria])

  const [idOperador, setIdOperador] = useState('')
  const [idCliente, setIdCliente] = useState('')
  const [nomeCliente, setNomeCliente] = useState<string | null>(null)
  const [buscandoCliente, setBuscandoCliente] = useState(false)
  const [idPedido, setIdPedido] = useState('')
  const [venda, setVenda] = useState('')
  const [devolucao, setDevolucao] = useState('')
  const [dataFaturamento, setDataFaturamento] = useState(() => {
    const hoje = dayjs()
    return hoje.format('YYYY-MM') === referencia.slice(0, 7) ? hoje.format('YYYY-MM-DD') : referencia
  })
  const [observacao, setObservacao] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [excluindo, setExcluindo] = useState<number | null>(null)

  // uma operadora só: já vem escolhida
  useEffect(() => {
    if (operadores.data?.length === 1) setIdOperador(String(operadores.data[0].idPessoaTelevendas))
  }, [operadores.data])

  // nome do cliente ao digitar o código (espera parar de digitar)
  useEffect(() => {
    setNomeCliente(null)
    const id = Number(idCliente)
    if (!Number.isInteger(id) || id <= 0) return
    let ativo = true
    const t = setTimeout(() => {
      setBuscandoCliente(true)
      getNomeCliente(id)
        .then((nome) => ativo && setNomeCliente(nome ?? ''))
        .catch(() => ativo && setNomeCliente(null))
        .finally(() => ativo && setBuscandoCliente(false))
    }, 400)
    return () => {
      ativo = false
      clearTimeout(t)
    }
  }, [idCliente])

  const valorVenda = numero(venda)
  const valorDevolucao = devolucao.trim() ? numero(devolucao) : 0
  const podeSalvar =
    !salvando && !!idOperador && Number(idCliente) > 0 && !!nomeCliente && !!idPedido.trim() && valorVenda > 0 && valorDevolucao >= 0 && !!dataFaturamento

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!podeSalvar) return
    setSalvando(true)
    setErro(null)
    try {
      await incluirLancamento({
        referencia,
        industria,
        idPessoaTelevendas: Number(idOperador),
        idPessoaCliente: Number(idCliente),
        idPedido: idPedido.trim(),
        venda: valorVenda,
        devolucao: valorDevolucao,
        dataFaturamento,
        observacao: observacao.trim() || null,
      })
      setIdCliente('')
      setIdPedido('')
      setVenda('')
      setDevolucao('')
      setObservacao('')
      lancamentos.reload()
      onAlterado()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao salvar o lançamento.')
    } finally {
      setSalvando(false)
    }
  }

  async function excluir(id: number, pedido: string) {
    if (!window.confirm(`Excluir o lançamento do pedido ${pedido}? Ele deixa de contar no resultado.`)) return
    setExcluindo(id)
    setErro(null)
    try {
      await excluirLancamento(id)
      lancamentos.reload()
      onAlterado()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao excluir o lançamento.')
    } finally {
      setExcluindo(null)
    }
  }

  const semOperadora = operadores.data && operadores.data.length === 0

  return (
    <section aria-label="Lançamento manual" className="flex flex-col gap-3 rounded-xl border border-github-btn-green bg-github-bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold">Lançamento manual · {titulo}</h2>
          <p className="text-xs text-github-text-muted">
            Pedido e cliente que contam no resultado de {dayjs(referencia).format('MM/YYYY')}. Soma na venda e positiva o cliente se ele ainda não
            estava positivado nesta indústria.
          </p>
        </div>
        <button type="button" onClick={onFechar} aria-label="Fechar lançamento manual" className="rounded p-1 text-github-text-muted hover:bg-github-bg-hover">
          <X size={16} />
        </button>
      </div>

      {operadores.error && <ErrorState message={operadores.error} onRetry={operadores.reload} />}
      {semOperadora && (
        <p className="text-sm text-github-text-muted">Nenhuma operadora tem resultado nesta indústria no mês, então não há a quem creditar o lançamento.</p>
      )}

      {!semOperadora && (
        <form onSubmit={salvar} className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <label className={rotulo}>
            Operadora
            <select value={idOperador} onChange={(e) => setIdOperador(e.target.value)} className={campo} required>
              <option value="">Escolha…</option>
              {(operadores.data ?? []).map((o) => (
                <option key={o.idPessoaTelevendas} value={o.idPessoaTelevendas}>
                  {o.digitador ?? o.idPessoaTelevendas}
                </option>
              ))}
            </select>
          </label>
          <label className={rotulo}>
            Código do cliente
            <input inputMode="numeric" value={idCliente} onChange={(e) => setIdCliente(e.target.value.replace(/\D/g, ''))} className={campo} required />
            <span className={`truncate text-[11px] font-normal ${nomeCliente === '' ? 'text-red-500' : ''}`}>
              {buscandoCliente ? 'Buscando…' : nomeCliente === '' ? 'Cliente não encontrado' : nomeCliente ?? ' '}
            </span>
          </label>
          <label className={rotulo}>
            Pedido
            <input value={idPedido} onChange={(e) => setIdPedido(e.target.value)} maxLength={50} className={campo} required />
          </label>
          <label className={rotulo}>
            Data de faturamento
            <input type="date" value={dataFaturamento} onChange={(e) => setDataFaturamento(e.target.value)} className={campo} required />
          </label>
          <label className={rotulo}>
            Venda (R$)
            <input inputMode="decimal" value={venda} onChange={(e) => setVenda(e.target.value)} placeholder="0,00" className={campo} required />
          </label>
          <label className={rotulo}>
            Devolução (R$)
            <input inputMode="decimal" value={devolucao} onChange={(e) => setDevolucao(e.target.value)} placeholder="0,00" className={campo} />
          </label>
          <label className={`${rotulo} sm:col-span-2 lg:col-span-1`}>
            Observação
            <input value={observacao} onChange={(e) => setObservacao(e.target.value)} maxLength={300} className={campo} />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={!podeSalvar}
              className="flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-github-btn-green px-3 text-sm font-semibold text-white hover:bg-github-btn-green-hover disabled:opacity-50"
            >
              <Plus size={15} /> {salvando ? 'Salvando…' : 'Lançar'}
            </button>
          </div>
        </form>
      )}

      {erro && <p className="rounded-md bg-red-500/10 px-2.5 py-1.5 text-sm text-red-500">{erro}</p>}

      {lancamentos.error && <ErrorState message={lancamentos.error} onRetry={lancamentos.reload} />}
      {lancamentos.data && lancamentos.data.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-github-border">
          <table className="w-full text-left text-xs">
            <thead className="bg-github-bg-hover text-[10px] uppercase tracking-wide text-github-text-muted">
              <tr>
                <th className="py-1.5 pl-3 font-medium">Cliente</th>
                <th className="px-2 py-1.5 font-medium">Operadora</th>
                <th className="px-2 py-1.5 font-medium">Pedido</th>
                <th className="px-2 py-1.5 font-medium">Faturamento</th>
                <th className="px-2 py-1.5 text-right font-medium">Líquido</th>
                <th className="px-2 py-1.5 font-medium">Situação</th>
                <th className="py-1.5 pl-2 pr-3" />
              </tr>
            </thead>
            <tbody>
              {lancamentos.data.map((l) => (
                <tr key={l.id} className="border-t border-github-border">
                  <td className="max-w-[16rem] py-1.5 pl-3">
                    <span className="block truncate font-semibold">{l.razaoSocial ?? '-'}</span>
                    <span className="block text-github-text-muted">
                      Cód. {l.idPessoaCliente}
                      {l.observacao && <> · {l.observacao}</>}
                    </span>
                  </td>
                  <td className="max-w-[10rem] truncate px-2 py-1.5">{l.digitador ?? '-'}</td>
                  <td className="px-2 py-1.5">{l.idPedido}</td>
                  <td className="whitespace-nowrap px-2 py-1.5">{dayjs(l.dataFaturamento).format('DD/MM/YYYY')}</td>
                  <td className="whitespace-nowrap px-2 py-1.5 text-right font-semibold">{formatCurrency(l.totalVenda)}</td>
                  <td className="px-2 py-1.5">
                    {!l.contando ? (
                      <span className="text-github-text-muted" title="A carga diária passou a trazer este pedido: o lançamento não soma de novo">
                        Já veio na carga
                      </span>
                    ) : l.positivou ? (
                      <span className="rounded bg-[#639922]/15 px-1.5 text-[11px] font-medium text-[#639922]">Positivou</span>
                    ) : (
                      <span className="text-github-text-muted" title="O cliente já estava positivado: soma só na venda">
                        Soma na venda
                      </span>
                    )}
                  </td>
                  <td className="py-1.5 pl-2 pr-3 text-right">
                    <button
                      type="button"
                      onClick={() => excluir(l.id, l.idPedido)}
                      disabled={excluindo === l.id}
                      aria-label={`Excluir lançamento do pedido ${l.idPedido}`}
                      className="rounded p-1 text-github-text-muted hover:bg-github-bg-hover hover:text-red-500 disabled:opacity-50"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {lancamentos.data && lancamentos.data.length === 0 && (
        <p className="text-xs text-github-text-muted">Nenhum lançamento manual nesta indústria no mês.</p>
      )}
    </section>
  )
}
