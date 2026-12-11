import { useEffect, useState } from 'react'
import { Loader2, Target } from 'lucide-react'
import { getClientesFaltantes } from '../lib/campanhaFaltantes'
import { useApiResource } from '../lib/useApiResource'

interface Props {
  idCampaign: number
  idPessoa: number
}

const VISIVEIS = 8
const cartao = 'rounded-xl border border-github-border bg-github-bg-card p-3'

/**
 * "Falta para positivar": os clientes da pessoa que ainda não fecharam o mix da campanha, quantos produtos
 * (marcas) faltam e quais. Os que faltam menos vêm primeiro. Some quando a campanha não tem essa consulta.
 */
export function ClientesFaltantesCard({ idCampaign, idPessoa }: Props) {
  const [todos, setTodos] = useState(false)
  const faltantes = useApiResource((signal) => getClientesFaltantes(idCampaign, idPessoa, signal), [idCampaign, idPessoa])

  const segundos = useSegundosCarregando(faltantes.loading)

  const titulo = (
    <h3 className="flex items-center gap-1.5 text-sm font-semibold">
      <Target size={15} /> Falta para positivar
    </h3>
  )

  if (faltantes.loading) {
    return (
      <section className={cartao} aria-label="Falta para positivar" aria-busy="true">
        {titulo}
        <p className="mt-2 flex items-center gap-2 text-xs text-github-text-muted" role="status">
          <Loader2 size={14} className="shrink-0 animate-spin" />
          <span>
            Calculando o que falta em cada cliente…
            {segundos >= 5 && <span className="tabular-nums"> {segundos}s</span>}
          </span>
        </p>
        <p className="mt-0.5 text-[11px] text-github-text-muted">Pode levar até 1 minuto.</p>
        <ul className="mt-2 flex flex-col gap-2 border-t border-github-border pt-2" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="flex animate-pulse flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="h-3.5 w-2/3 rounded bg-github-bg-hover" />
                <div className="h-4 w-12 rounded-full bg-github-bg-hover" />
              </div>
              <div className="h-3 w-1/3 rounded bg-github-bg-hover" />
            </li>
          ))}
        </ul>
      </section>
    )
  }
  // Campanha sem consulta de faltantes: nada a mostrar
  if (!faltantes.error && faltantes.data === null) return null

  if (faltantes.error || !faltantes.data) {
    return (
      <section className={cartao} aria-label="Falta para positivar">
        {titulo}
        <p className="mt-1 text-xs text-github-text-muted">Não foi possível carregar agora.</p>
      </section>
    )
  }

  const clientes = faltantes.data
  const quaseLa = clientes.filter((c) => c.qtdeMarcasFaltantes === 1).length
  const lista = todos ? clientes : clientes.slice(0, VISIVEIS)

  return (
    <section className={cartao} aria-label="Falta para positivar">
      {titulo}
      {clientes.length === 0 ? (
        <p className="mt-1 text-xs text-github-text-muted">Nenhum cliente seu com produto faltando para positivar.</p>
      ) : (
        <>
          <p className="mt-1 text-xs text-github-text-muted">
            {clientes.length.toLocaleString('pt-BR')} {clientes.length === 1 ? 'cliente' : 'clientes'}
            {quaseLa > 0 && (
              <>
                {' · '}
                <strong className="font-semibold text-green-700 dark:text-green-400">
                  {quaseLa.toLocaleString('pt-BR')} a 1 produto
                </strong>
              </>
            )}
          </p>
          <ul className={`mt-2 flex flex-col divide-y divide-github-border border-t border-github-border ${todos ? 'max-h-96 overflow-y-auto' : ''}`}>
            {lista.map((c) => (
              <li key={c.idCliente} className="flex flex-col gap-1 py-2">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="min-w-0 truncate text-sm font-medium" title={c.nomeCliente ?? undefined}>
                    <span className="tabular-nums">{c.idCliente}</span>
                    {c.nomeCliente && <span className="ml-1.5 font-normal text-github-text-muted">{c.nomeCliente}</span>}
                  </p>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                      c.qtdeMarcasFaltantes === 1
                        ? 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300'
                        : 'bg-github-bg-hover text-github-text-muted'
                    }`}
                  >
                    falta {c.qtdeMarcasFaltantes}
                  </span>
                </div>
                {c.marcasFaltantes && (
                  <div className="flex flex-wrap gap-1">
                    {c.marcasFaltantes.split(',').map((m) => (
                      <span key={m} className="rounded border border-github-border px-1.5 text-[11px] font-medium">
                        {m.trim()}
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-[11px] text-github-text-muted">
                  {c.qtdeMarcasCompradas} de {c.qtdeMarcasExigidas} no mix
                </p>
              </li>
            ))}
          </ul>
          {clientes.length > VISIVEIS && (
            <button
              type="button"
              onClick={() => setTodos((v) => !v)}
              className="mt-1 h-8 w-full rounded-md border border-github-border text-xs font-medium hover:bg-github-bg-hover"
            >
              {todos ? 'Mostrar menos' : `Ver todos (${clientes.length - VISIVEIS})`}
            </button>
          )}
        </>
      )}
    </section>
  )
}

/** Segundos desde que começou a carregar (zera quando para). */
function useSegundosCarregando(carregando: boolean) {
  const [segundos, setSegundos] = useState(0)
  useEffect(() => {
    setSegundos(0)
    if (!carregando) return
    const inicio = Date.now()
    const id = window.setInterval(() => setSegundos(Math.floor((Date.now() - inicio) / 1000)), 1000)
    return () => window.clearInterval(id)
  }, [carregando])
  return segundos
}
