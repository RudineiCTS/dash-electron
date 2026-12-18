import { ReactNode, useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { FiArrowDown, FiArrowUp, FiDownload, FiRefreshCw, FiSearch } from "react-icons/fi";
import { Ordenacao, useOrdenacao } from "../../hook/useOrdenacao";
import { useRecursoApi } from "../../hook/useRecursoApi";
import {
  getProspeccaoCarteira,
  getProspeccaoClientes,
  getProspeccaoMeses,
  getProspeccaoResumo,
} from "../../services/prospeccao";
import { exportarExcel } from "../../utils/exportarExcel";
import { formatCurrency } from "../../utils/formateCurrency";

/*
 * Painel de prospecção no desktop: mesma lógica do site web na visão de gestor (todas as operadoras).
 * Resumo por operadora -> clique abre os clientes dela; Carteira mostra quem já positivou e quem falta.
 */

const PAGE_SIZE = 40;
const TODOS = "";
const campo =
  "h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none focus:border-[#dd8100]";
const rotulo = "flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-gray-400";

type Aba = "resumo" | "clientes" | "carteira";

/** "SEM VENDAS NOS ÚLTIMOS 6 MESES" -> "Sem vendas nos últimos 6 meses". */
function tipoEmTexto(tipo: string | null) {
  const t = (tipo ?? "Sem tipo").toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function corDoTipo(tipo: string | null) {
  const t = (tipo ?? "").toUpperCase();
  if (t.includes("RECENTE")) return "bg-green-100 text-green-700";
  if (t.includes("SEM VENDA")) return "bg-amber-100 text-amber-700";
  return "bg-gray-100 text-gray-500";
}

function Th({
  children,
  chave,
  ord,
  onAlternar,
  direita,
}: {
  children: ReactNode;
  chave: string;
  ord: Ordenacao | null;
  onAlternar: (chave: string) => void;
  direita?: boolean;
}) {
  const ativa = ord?.chave === chave;
  return (
    <th className={`px-3 py-2.5 font-bold ${direita ? "text-right" : "text-left"}`}>
      <button
        type="button"
        onClick={() => onAlternar(chave)}
        className={`inline-flex items-center gap-1 uppercase cursor-pointer hover:text-gray-800 ${ativa ? "text-gray-800" : ""}`}
      >
        {children}
        {ativa && (ord?.direcao === "asc" ? <FiArrowUp size={12} /> : <FiArrowDown size={12} />)}
      </button>
    </th>
  );
}

function Aviso({ children, erro, onTentar }: { children: ReactNode; erro?: boolean; onTentar?: () => void }) {
  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
        erro ? "border-red-200 bg-red-50 text-red-600" : "border-gray-200 bg-white text-gray-500"
      }`}
    >
      <span>{children}</span>
      {onTentar && (
        <button type="button" onClick={onTentar} className="font-semibold underline cursor-pointer">
          Tentar de novo
        </button>
      )}
    </div>
  );
}

const Carregando = () => <div className="h-40 animate-pulse rounded-xl border border-gray-200 bg-white" aria-busy="true" />;

function BotaoExcel({ total, onClick }: { total: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={total === 0}
      className="flex h-10 items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
    >
      <FiDownload size={15} /> Exportar Excel ({total.toLocaleString("pt-BR")})
    </button>
  );
}

interface ProspeccaoPainelProps {
  /** Último dia do mês escolhido no cabeçalho (YYYY-MM-DD): o painel mostra as competências desse mês. */
  dataFim: string | null;
}

export function ProspeccaoPainel({ dataFim }: ProspeccaoPainelProps) {
  const meses = useRecursoApi((signal) => getProspeccaoMeses(signal), []);
  const [aba, setAba] = useState<Aba>("resumo");
  const [mes, setMes] = useState<string | null>(null);
  const [tipo, setTipo] = useState(TODOS);
  const [operadora, setOperadora] = useState(TODOS);
  const [busca, setBusca] = useState("");
  const [limite, setLimite] = useState(PAGE_SIZE);

  /** Competências do mês do cabeçalho (a do mês corrente pode ser parcial, ex.: 18/12/2026). */
  const competencias = useMemo(
    () => (meses.data ?? []).filter((m) => !!dataFim && dayjs(m.competencia).isSame(dayjs(dataFim), "month")),
    [meses.data, dataFim]
  );

  // troca de mês no cabeçalho: volta para a primeira competência daquele mês
  useEffect(() => {
    setMes(competencias.length ? dayjs(competencias[0].competencia).format("YYYY-MM-DD") : null);
    setTipo(TODOS);
    setOperadora(TODOS);
    setLimite(PAGE_SIZE);
  }, [competencias]);

  const resumo = useRecursoApi((signal) => (mes ? getProspeccaoResumo(mes, null, signal) : Promise.resolve([])), [mes]);
  const clientes = useRecursoApi((signal) => (mes ? getProspeccaoClientes(mes, null, signal) : Promise.resolve([])), [mes]);

  const linhasResumo = useMemo(() => resumo.data ?? [], [resumo.data]);
  const { ordenadas: resumoOrdenado, ord: ordResumo, alternar: alternarResumo } = useOrdenacao(linhasResumo, {
    operadora: (r) => r.nomeDigitador,
    positivados: (r) => r.totalPositivado,
    meta: (r) => r.metaPositivados,
    faturado: (r) => r.totalFaturado,
    lojaVirtual: (r) => r.totalLojaVirtual,
    internet: (r) => r.totalInternet,
    premio: (r) => r.premio,
  });
  const totalResumo = useMemo(
    () => ({
      positivados: linhasResumo.reduce((s, r) => s + r.totalPositivado, 0),
      faturado: linhasResumo.reduce((s, r) => s + r.totalFaturado, 0),
      lojaVirtual: linhasResumo.reduce((s, r) => s + r.totalLojaVirtual, 0),
      internet: linhasResumo.reduce((s, r) => s + r.totalInternet, 0),
      premio: linhasResumo.reduce((s, r) => s + r.premio, 0),
    }),
    [linhasResumo]
  );

  const todos = useMemo(() => clientes.data ?? [], [clientes.data]);
  const tipos = useMemo(
    () => [...new Set(todos.map((c) => c.tipoProspeccao).filter((t): t is string => !!t))].sort(),
    [todos]
  );
  const operadoras = useMemo(
    () =>
      [...new Set(todos.map((c) => c.nomeDigitador).filter((d): d is string => !!d))].sort((a, b) =>
        a.localeCompare(b, "pt-BR")
      ),
    [todos]
  );
  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return todos.filter(
      (c) =>
        (!tipo || c.tipoProspeccao === tipo) &&
        (!operadora || c.nomeDigitador === operadora) &&
        (!termo || (c.nomeCliente ?? "").toLowerCase().includes(termo) || String(c.idCliente).includes(termo))
    );
  }, [todos, tipo, operadora, busca]);
  const { ordenadas, ord, alternar } = useOrdenacao(visiveis, {
    cliente: (c) => c.nomeCliente,
    operadora: (c) => c.nomeDigitador,
    mes: (c) => c.sequenciaMeses,
    tipo: (c) => c.tipoProspeccao,
    faturado: (c) => c.totalFaturado,
    lojaVirtual: (c) => c.faturamentoLojaVirtual,
    internet: (c) => c.faturamentoInternet,
  });
  const soma = (f: (c: (typeof todos)[number]) => number) => visiveis.reduce((s, c) => s + f(c), 0);

  function baixarClientes() {
    exportarExcel({
      arquivo: `prospeccao-clientes-${mes ?? "competencia"}`,
      aba: "Clientes",
      totalizar: true,
      linhas: ordenadas,
      colunas: [
        { titulo: "Código", tipo: "numero", largura: 10, valor: (c) => c.idCliente },
        { titulo: "Cliente", largura: 40, valor: (c) => c.nomeCliente },
        { titulo: "Operadora", largura: 32, valor: (c) => c.nomeDigitador },
        { titulo: "Mês nº", tipo: "numero", largura: 8, valor: (c) => c.sequenciaMeses },
        { titulo: "Tipo", largura: 32, valor: (c) => tipoEmTexto(c.tipoProspeccao) },
        { titulo: "Faturado", tipo: "moeda", largura: 14, valor: (c) => c.totalFaturado },
        { titulo: "Loja virtual", tipo: "moeda", largura: 14, valor: (c) => c.faturamentoLojaVirtual },
        { titulo: "Internet", tipo: "moeda", largura: 14, valor: (c) => c.faturamentoInternet },
        { titulo: "Inserido manualmente", largura: 12, valor: (c) => (c.inseridoManual ? "Sim" : "Não") },
      ],
    });
  }

  function baixarResumo() {
    exportarExcel({
      arquivo: `prospeccao-resumo-${mes ?? "competencia"}`,
      aba: "Resumo",
      totalizar: true,
      linhas: resumoOrdenado,
      colunas: [
        { titulo: "Operadora", largura: 36, valor: (r) => r.nomeDigitador },
        { titulo: "Positivados", tipo: "numero", largura: 12, valor: (r) => r.totalPositivado },
        { titulo: "Meta positivados", tipo: "numero", largura: 16, valor: (r) => r.metaPositivados },
        { titulo: "Faturado", tipo: "moeda", largura: 14, valor: (r) => r.totalFaturado },
        { titulo: "Loja virtual", tipo: "moeda", largura: 14, valor: (r) => r.totalLojaVirtual },
        { titulo: "Internet", tipo: "moeda", largura: 14, valor: (r) => r.totalInternet },
        { titulo: "Prêmio", tipo: "moeda", largura: 14, valor: (r) => r.premio },
      ],
    });
  }

  const recarregar = () => {
    resumo.recarregar();
    clientes.recarregar();
  };

  return (
    <div className="mx-4 flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-extrabold text-gray-800">
          Prospecção
          <span className="ml-2 text-xs font-semibold tracking-[0.15em] text-[#dd8100]">PAINEL DE CLIENTES</span>
        </h2>
        {todos.length > 0 && aba !== "carteira" && (
          <p className="text-sm text-gray-500">
            <strong className="font-semibold text-gray-800">{todos.length.toLocaleString("pt-BR")}</strong> clientes na
            competência
          </p>
        )}
      </div>

      <div role="tablist" className="flex w-fit gap-0.5 rounded-lg bg-gray-100 p-0.5">
        {(
          [
            { id: "resumo", label: "Resumo" },
            { id: "clientes", label: "Clientes" },
            { id: "carteira", label: "Carteira" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={aba === t.id}
            onClick={() => setAba(t.id)}
            className={`h-9 rounded-md px-4 text-sm font-semibold cursor-pointer ${
              aba === t.id ? "bg-white text-gray-800 shadow-sm" : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {aba === "carteira" ? (
        <CarteiraProspeccao
          operadoras={linhasResumo
            .filter((r) => r.idPessoaTelevendas != null)
            .map((r) => ({ id: r.idPessoaTelevendas as number, nome: r.nomeDigitador ?? `Pessoa ${r.idPessoaTelevendas}` }))}
        />
      ) : meses.error ? (
        <Aviso erro onTentar={meses.recarregar}>
          {meses.error}
        </Aviso>
      ) : meses.loading ? (
        <Carregando />
      ) : competencias.length === 0 ? (
        <Aviso>
          Nenhuma competência de prospecção em {dataFim ? dayjs(dataFim).format("MM/YYYY") : "-"}. Troque o período no
          cabeçalho.
        </Aviso>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <label className={rotulo}>
              Competência
              <select
                className={campo}
                value={mes ?? ""}
                onChange={(e) => {
                  setMes(e.target.value);
                  setTipo(TODOS);
                  setOperadora(TODOS);
                  setLimite(PAGE_SIZE);
                }}
              >
                {competencias.map((m) => {
                  const v = dayjs(m.competencia).format("YYYY-MM-DD");
                  return (
                    <option key={v} value={v}>
                      {dayjs(m.competencia).format("DD/MM/YYYY")}
                    </option>
                  );
                })}
              </select>
            </label>
            {aba === "clientes" && (
              <>
                <label className={rotulo}>
                  Tipo
                  <select
                    className={campo}
                    value={tipo}
                    onChange={(e) => {
                      setTipo(e.target.value);
                      setLimite(PAGE_SIZE);
                    }}
                  >
                    <option value={TODOS}>Todos</option>
                    {tipos.map((t) => (
                      <option key={t} value={t}>
                        {tipoEmTexto(t)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={rotulo}>
                  Operadora
                  <select
                    className={campo}
                    value={operadora}
                    onChange={(e) => {
                      setOperadora(e.target.value);
                      setLimite(PAGE_SIZE);
                    }}
                  >
                    <option value={TODOS}>Todas</option>
                    {operadoras.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={`${rotulo} relative`}>
                  Buscar cliente
                  <FiSearch size={14} className="pointer-events-none absolute bottom-3 left-3 text-gray-400" />
                  <input
                    className={`${campo} pl-9`}
                    placeholder="Nome ou código"
                    value={busca}
                    onChange={(e) => {
                      setBusca(e.target.value);
                      setLimite(PAGE_SIZE);
                    }}
                  />
                </label>
              </>
            )}
            <div className="ml-auto flex gap-2">
              <button
                type="button"
                onClick={recarregar}
                title="Recarregar"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                <FiRefreshCw size={15} />
              </button>
              {aba === "resumo" ? (
                <BotaoExcel total={resumoOrdenado.length} onClick={baixarResumo} />
              ) : (
                <BotaoExcel total={ordenadas.length} onClick={baixarClientes} />
              )}
            </div>
          </div>

          {aba === "resumo" ? (
            resumo.error ? (
              <Aviso erro onTentar={resumo.recarregar}>
                {resumo.error}
              </Aviso>
            ) : resumo.loading ? (
              <Carregando />
            ) : linhasResumo.length === 0 ? (
              <Aviso>Nenhum cliente em prospecção nesta competência.</Aviso>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500">
                    <tr>
                      <Th chave="operadora" ord={ordResumo} onAlternar={alternarResumo}>Operadora</Th>
                      <Th chave="positivados" ord={ordResumo} onAlternar={alternarResumo} direita>Positivados</Th>
                      <Th chave="meta" ord={ordResumo} onAlternar={alternarResumo} direita>Meta</Th>
                      <Th chave="faturado" ord={ordResumo} onAlternar={alternarResumo} direita>Faturado</Th>
                      <Th chave="lojaVirtual" ord={ordResumo} onAlternar={alternarResumo} direita>Loja virtual</Th>
                      <Th chave="internet" ord={ordResumo} onAlternar={alternarResumo} direita>Internet</Th>
                      <Th chave="premio" ord={ordResumo} onAlternar={alternarResumo} direita>Prêmio</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumoOrdenado.map((r) => {
                      const bateu = r.totalPositivado >= r.metaPositivados && r.metaPositivados > 0;
                      return (
                        <tr
                          key={r.idPessoaTelevendas ?? r.nomeDigitador}
                          onClick={() => {
                            setOperadora(r.nomeDigitador ?? TODOS);
                            setAba("clientes");
                          }}
                          title="Ver os clientes desta operadora"
                          className="cursor-pointer border-t border-gray-100 hover:bg-orange-50"
                        >
                          <td className="px-3 py-2.5 font-semibold text-gray-800">
                            {r.nomeDigitador ?? `Pessoa ${r.idPessoaTelevendas}`}
                          </td>
                          <td className={`px-3 py-2.5 text-right font-semibold ${bateu ? "text-green-700" : "text-gray-800"}`}>
                            {r.totalPositivado.toLocaleString("pt-BR")}
                          </td>
                          <td className="px-3 py-2.5 text-right text-gray-500">{r.metaPositivados.toLocaleString("pt-BR")}</td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-gray-800">
                            {formatCurrency(r.totalFaturado)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right text-gray-600">{formatCurrency(r.totalLojaVirtual)}</td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right text-gray-600">{formatCurrency(r.totalInternet)}</td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold">
                            {r.premio > 0 ? (
                              <span className="text-green-700">{formatCurrency(r.premio)}</span>
                            ) : (
                              <span className="font-normal text-gray-400">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="border-t border-gray-200 bg-gray-50 font-bold text-gray-800">
                      <td className="px-3 py-2.5">Total</td>
                      <td className="px-3 py-2.5 text-right">{totalResumo.positivados.toLocaleString("pt-BR")}</td>
                      <td className="px-3 py-2.5" />
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">{formatCurrency(totalResumo.faturado)}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">{formatCurrency(totalResumo.lojaVirtual)}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">{formatCurrency(totalResumo.internet)}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">{formatCurrency(totalResumo.premio)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )
          ) : clientes.error ? (
            <Aviso erro onTentar={clientes.recarregar}>
              {clientes.error}
            </Aviso>
          ) : clientes.loading ? (
            <Carregando />
          ) : todos.length === 0 ? (
            <Aviso>Nenhum cliente em prospecção nesta competência.</Aviso>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {[
                  { rotulo: "Clientes", valor: visiveis.length.toLocaleString("pt-BR") },
                  { rotulo: "Faturado", valor: formatCurrency(soma((c) => c.totalFaturado)) },
                  { rotulo: "Loja virtual", valor: formatCurrency(soma((c) => c.faturamentoLojaVirtual)) },
                  { rotulo: "Internet", valor: formatCurrency(soma((c) => c.faturamentoInternet)) },
                ].map((s) => (
                  <div key={s.rotulo} className="rounded-xl border border-gray-200 bg-white px-4 py-3">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400">{s.rotulo}</p>
                    <p className="text-lg font-bold text-gray-800">{s.valor}</p>
                  </div>
                ))}
              </div>

              <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500">
                    <tr>
                      <Th chave="cliente" ord={ord} onAlternar={alternar}>Cliente</Th>
                      <Th chave="operadora" ord={ord} onAlternar={alternar}>Operadora</Th>
                      <Th chave="mes" ord={ord} onAlternar={alternar} direita>Mês nº</Th>
                      <Th chave="tipo" ord={ord} onAlternar={alternar}>Tipo</Th>
                      <Th chave="faturado" ord={ord} onAlternar={alternar} direita>Faturado</Th>
                      <Th chave="lojaVirtual" ord={ord} onAlternar={alternar} direita>Loja virtual</Th>
                      <Th chave="internet" ord={ord} onAlternar={alternar} direita>Internet</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {ordenadas.slice(0, limite).map((c) => (
                      <tr key={`${c.idCliente}-${c.idPessoaTelevendas}`} className="border-t border-gray-100">
                        <td className="px-3 py-2.5">
                          <span className="font-semibold text-gray-800">{c.nomeCliente ?? `Cliente ${c.idCliente}`}</span>
                          <span className="ml-1.5 text-xs text-gray-400">{c.idCliente}</span>
                          {c.inseridoManual && (
                            <span
                              title="Cliente incluído manualmente no painel (não veio da apuração automática)"
                              className="ml-2 inline-block whitespace-nowrap rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800"
                            >
                              Manual
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-gray-600">{c.nomeDigitador ?? "-"}</td>
                        <td className="px-3 py-2.5 text-right text-gray-700">{c.sequenciaMeses ?? "-"}</td>
                        <td className="px-3 py-2.5">
                          <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-semibold ${corDoTipo(c.tipoProspeccao)}`}>
                            {tipoEmTexto(c.tipoProspeccao)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-gray-800">
                          {formatCurrency(c.totalFaturado)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right text-gray-600">{formatCurrency(c.faturamentoLojaVirtual)}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right text-gray-600">{formatCurrency(c.faturamentoInternet)}</td>
                      </tr>
                    ))}
                    {visiveis.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-sm text-gray-400">
                          Nenhum cliente com esses filtros.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {todos.some((c) => c.inseridoManual) && (
                <p className="flex items-center gap-2 text-xs text-gray-500">
                  <span className="inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                    Manual
                  </span>
                  Cliente incluído manualmente no painel, fora da apuração automática.
                </p>
              )}

              {visiveis.length > limite && (
                <button
                  type="button"
                  onClick={() => setLimite((n) => n + PAGE_SIZE)}
                  className="h-10 rounded-lg border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Mostrar mais ({visiveis.length - limite})
                </button>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

type Situacao = "todos" | "vendeu" | "pendentes";

/** Carteira de uma operadora no mês atual inteiro: quem já positivou e quem ainda falta. */
function CarteiraProspeccao({ operadoras }: { operadoras: { id: number; nome: string }[] }) {
  const [escolhida, setEscolhida] = useState<number | null>(null);
  const [situacao, setSituacao] = useState<Situacao>("todos");
  const [busca, setBusca] = useState("");
  const [limite, setLimite] = useState(PAGE_SIZE);

  const carteira = useRecursoApi(
    (signal) => (escolhida ? getProspeccaoCarteira(escolhida, signal) : Promise.resolve([])),
    [escolhida]
  );
  const todos = useMemo(() => carteira.data ?? [], [carteira.data]);
  const venderam = todos.filter((c) => c.noPainel).length;
  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return todos.filter(
      (c) =>
        (situacao === "todos" || (situacao === "vendeu" ? c.noPainel : !c.noPainel)) &&
        (!termo || (c.nomeCliente ?? "").toLowerCase().includes(termo) || String(c.idCliente).includes(termo))
    );
  }, [todos, situacao, busca]);
  const { ordenadas, ord, alternar } = useOrdenacao(visiveis, {
    cliente: (c) => c.nomeCliente,
    situacao: (c) => c.noPainel,
    cadastro: (c) => c.dataCadastroCliente,
    limite: (c) => c.limiteUtilizado,
    telefone: (c) => c.telefone,
    vendas: (c) => c.vendas3Meses,
  });

  function baixarExcel() {
    const nome = operadoras.find((o) => o.id === escolhida)?.nome ?? String(escolhida ?? "");
    exportarExcel({
      arquivo: `prospeccao-carteira-${nome}-${dayjs().format("YYYY-MM")}`.replace(/\s+/g, "-"),
      aba: "Carteira",
      linhas: ordenadas,
      colunas: [
        { titulo: "Cód. cliente", tipo: "numero", largura: 12, valor: (c) => c.idCliente },
        { titulo: "Cliente", largura: 44, valor: (c) => c.nomeCliente },
        { titulo: "Situação", largura: 16, valor: (c) => (c.noPainel ? "Positivado" : "Não positivado") },
        { titulo: "Cadastro", largura: 12, valor: (c) => (c.dataCadastroCliente ? dayjs(c.dataCadastroCliente).format("DD/MM/YYYY") : null) },
        { titulo: "Limite utilizado", tipo: "moeda", largura: 16, valor: (c) => c.limiteUtilizado },
        { titulo: "Telefone", largura: 18, valor: (c) => c.telefone },
        { titulo: "Telefone 2", largura: 18, valor: (c) => c.telefone2 },
        { titulo: "Vendas 3 meses", tipo: "moeda", largura: 16, valor: (c) => c.vendas3Meses },
      ],
    });
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className={rotulo}>
          Operadora
          <select
            className={campo}
            value={escolhida ?? ""}
            onChange={(e) => {
              setEscolhida(e.target.value ? Number(e.target.value) : null);
              setLimite(PAGE_SIZE);
            }}
          >
            <option value="">Escolha uma operadora</option>
            {operadoras.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nome}
              </option>
            ))}
          </select>
        </label>
        {escolhida != null && (
          <>
            <label className={rotulo}>
              Situação
              <select
                className={campo}
                value={situacao}
                onChange={(e) => {
                  setSituacao(e.target.value as Situacao);
                  setLimite(PAGE_SIZE);
                }}
              >
                <option value="todos">Todos</option>
                <option value="pendentes">Não positivados</option>
                <option value="vendeu">Positivados</option>
              </select>
            </label>
            <label className={`${rotulo} relative`}>
              Buscar cliente
              <FiSearch size={14} className="pointer-events-none absolute bottom-3 left-3 text-gray-400" />
              <input
                className={`${campo} pl-9`}
                placeholder="Nome ou código"
                value={busca}
                onChange={(e) => {
                  setBusca(e.target.value);
                  setLimite(PAGE_SIZE);
                }}
              />
            </label>
            <div className="ml-auto">
              <BotaoExcel total={ordenadas.length} onClick={baixarExcel} />
            </div>
          </>
        )}
      </div>
      <p className="text-xs text-gray-400">A carteira é sempre a do mês atual inteiro, independente do período do cabeçalho.</p>

      {escolhida == null ? (
        <Aviso>Escolha uma operadora para ver a carteira dela.</Aviso>
      ) : carteira.error ? (
        <Aviso erro onTentar={carteira.recarregar}>
          {carteira.error}
        </Aviso>
      ) : carteira.loading ? (
        <Carregando />
      ) : todos.length === 0 ? (
        <Aviso>Nenhum cliente na carteira neste mês.</Aviso>
      ) : (
        <>
          <p className="text-sm text-gray-500">
            <strong className="font-semibold text-gray-800">{todos.length.toLocaleString("pt-BR")}</strong> clientes na
            carteira · <strong className="font-semibold text-green-700">{venderam.toLocaleString("pt-BR")}</strong>{" "}
            positivados ·{" "}
            <strong className="font-semibold text-gray-800">{(todos.length - venderam).toLocaleString("pt-BR")}</strong> não
            positivados
          </p>
          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500">
                <tr>
                  <Th chave="cliente" ord={ord} onAlternar={alternar}>Cliente</Th>
                  <Th chave="situacao" ord={ord} onAlternar={alternar}>Situação</Th>
                  <Th chave="cadastro" ord={ord} onAlternar={alternar}>Cadastro</Th>
                  <Th chave="limite" ord={ord} onAlternar={alternar} direita>Limite utilizado</Th>
                  <Th chave="telefone" ord={ord} onAlternar={alternar}>Telefone</Th>
                  <Th chave="vendas" ord={ord} onAlternar={alternar} direita>Vendas 3 meses</Th>
                </tr>
              </thead>
              <tbody>
                {ordenadas.slice(0, limite).map((c) => (
                  <tr key={c.idCliente} className="border-t border-gray-100">
                    <td className="px-3 py-2.5">
                      <span className="font-semibold text-gray-800">{c.nomeCliente ?? `Cliente ${c.idCliente}`}</span>
                      <span className="ml-1.5 text-xs text-gray-400">{c.idCliente}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-semibold ${
                          c.noPainel ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {c.noPainel ? "Positivado" : "Não positivado"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-gray-500">
                      {c.dataCadastroCliente ? dayjs(c.dataCadastroCliente).format("DD/MM/YYYY") : "-"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right text-gray-700">{formatCurrency(c.limiteUtilizado)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-gray-500">
                      {[c.telefone, c.telefone2].filter((t) => !!t?.trim()).join(" · ") || "-"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-gray-800">
                      {formatCurrency(c.vendas3Meses)}
                    </td>
                  </tr>
                ))}
                {visiveis.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-sm text-gray-400">
                      Nenhum cliente com esses filtros.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {visiveis.length > limite && (
            <button
              type="button"
              onClick={() => setLimite((n) => n + PAGE_SIZE)}
              className="h-10 rounded-lg border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              Mostrar mais ({visiveis.length - limite})
            </button>
          )}
        </>
      )}
    </section>
  );
}
