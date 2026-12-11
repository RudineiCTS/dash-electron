import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { FiDownload, FiRefreshCw, FiSearch, FiX } from "react-icons/fi";
import { CampanhaDinamicaResumo, RetornoDetalhado, ValorCelula } from "../../../interfaces/CampanhaDinamica";
import { consultarDetalhado } from "../../../services/campanhaTelevendasDinamica";
import { downloadExcel } from "../../../utils/excelExport";

/** Linhas desenhadas na tela de uma vez (o Excel leva todas as filtradas). */
const LINHAS_NA_TELA = 1000;

const ISO_DATA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

function formatar(valor: ValorCelula): string {
  if (valor === null) return "";
  if (typeof valor === "number") return valor.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
  if (typeof valor === "boolean") return valor ? "Sim" : "Não";
  if (ISO_DATA.test(valor)) {
    const d = dayjs(valor);
    return d.format(d.hour() || d.minute() ? "DD/MM/YYYY HH:mm" : "DD/MM/YYYY");
  }
  return valor;
}

/** Valor para o Excel: número fica número, data fica DD/MM/AAAA, o resto texto. */
const paraExcel = (valor: ValorCelula): string | number | null =>
  typeof valor === "number" ? valor : valor === null ? null : formatar(valor);

/** Coluna que se soma no rodapé: numérica e que não é código (ID...). */
const ehSomavel = (coluna: string, linhas: ValorCelula[][], i: number) =>
  !/^id/i.test(coluna) && linhas.some((l) => typeof l[i] === "number") && linhas.every((l) => l[i] === null || typeof l[i] === "number");

const segundos = (ms: number) => `${(ms / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}s`;

interface ModalPedidosDetalhadoProps {
  campanha: CampanhaDinamicaResumo;
  onClose: () => void;
}

/** Roda o script detalhado da campanha (só leitura) e mostra os pedidos, com busca e exportação para Excel. */
export function ModalPedidosDetalhado({ campanha, onClose }: ModalPedidosDetalhadoProps) {
  const [retorno, setRetorno] = useState<RetornoDetalhado | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);
  const [busca, setBusca] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setCarregando(true);
    setErro("");
    consultarDetalhado(campanha.idCampanha, controller.signal)
      .then(setRetorno)
      .catch((e) => {
        if (e instanceof Error && (e.name === "CanceledError" || e.name === "AbortError")) return;
        setErro(e instanceof Error && e.message ? e.message : "Erro ao rodar o script detalhado.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setCarregando(false);
      });
    // fechar o modal cancela a consulta (a API desfaz e para o script)
    return () => controller.abort();
  }, [campanha.idCampanha, tentativa]);

  const termo = busca.trim().toLowerCase();
  const filtradas = useMemo(() => {
    if (!retorno) return [];
    if (!termo) return retorno.linhas;
    return retorno.linhas.filter((l) => l.some((v) => v !== null && formatar(v).toLowerCase().includes(termo)));
  }, [retorno, termo]);

  const totais = useMemo(() => {
    if (!retorno) return [];
    return retorno.colunas.map((c, i) =>
      ehSomavel(c, retorno.linhas, i) ? filtradas.reduce((s, l) => s + (typeof l[i] === "number" ? (l[i] as number) : 0), 0) : null
    );
  }, [retorno, filtradas]);

  function exportar() {
    if (!retorno) return;
    downloadExcel(
      retorno.colunas,
      filtradas.map((l) => l.map(paraExcel)),
      `pedidos-campanha-${campanha.idCampanha}-${dayjs().format("YYYYMMDD-HHmm")}.xlsx`,
      "Pedidos"
    );
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-4">
      <div className="flex h-[92vh] w-full max-w-7xl flex-col gap-4 rounded-xl bg-other-card p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-widest text-other-muted">
              Campanha {campanha.idCampanha} · pedidos (script detalhado)
            </span>
            <h2 className="text-lg font-extrabold text-other-text">{campanha.descricao || "Sem descrição"}</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--btn-secondary-border)] text-other-muted transition-colors hover:bg-[var(--btn-secondary-hover-bg)] cursor-pointer"
          >
            <FiX size={16} />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-other-muted">
            {carregando
              ? "Rodando o script detalhado no banco… (só leitura, nada é gravado)"
              : retorno
                ? `${filtradas.length.toLocaleString("pt-BR")} de ${retorno.linhas.length.toLocaleString("pt-BR")} linhas · ${segundos(retorno.duracaoMs)}`
                : ""}
          </span>
          <div className="flex items-center gap-2">
            <label className="flex h-10 w-72 items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 focus-within:border-[#32307B]">
              <FiSearch size={15} className="text-gray-400" />
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                disabled={!retorno}
                placeholder="Filtrar em qualquer coluna"
                className="w-full bg-transparent text-sm text-gray-700 outline-none placeholder:text-gray-400"
              />
            </label>
            <button
              type="button"
              onClick={() => setTentativa((n) => n + 1)}
              disabled={carregando}
              title="Rodar de novo"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FiRefreshCw size={15} />
            </button>
            <button
              type="button"
              onClick={exportar}
              disabled={!retorno || filtradas.length === 0}
              className="flex h-10 items-center gap-1.5 rounded-lg bg-[#32307B] px-4 text-sm font-semibold text-white hover:opacity-90 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FiDownload size={15} /> Excel
            </button>
          </div>
        </div>

        {retorno?.truncado && (
          <p className="-mt-2 text-xs font-semibold text-orange-600">
            O script devolveu mais de {retorno.limiteLinhas.toLocaleString("pt-BR")} linhas; só as primeiras vieram.
          </p>
        )}
        {erro && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 whitespace-pre-wrap">{erro}</div>
        )}

        {retorno && (
          <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-gray-200">
            <table className="w-full border-collapse text-sm">
              <thead className="sticky top-0 z-10">
                <tr className="bg-indigo-950 text-xs font-bold uppercase tracking-wide text-white">
                  {retorno.colunas.map((c, i) => (
                    <th key={i} className="whitespace-nowrap px-3 py-3 text-left">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtradas.length === 0 ? (
                  <tr>
                    <td colSpan={retorno.colunas.length} className="px-4 py-6 text-center text-gray-400">
                      {termo ? "Nenhuma linha com esse filtro." : "O script não devolveu nenhuma linha."}
                    </td>
                  </tr>
                ) : (
                  filtradas.slice(0, LINHAS_NA_TELA).map((linha, r) => (
                    <tr key={r} className="border-b border-gray-100 hover:bg-gray-50">
                      {linha.map((v, i) => (
                        <td
                          key={i}
                          className={`whitespace-nowrap px-3 py-2 text-gray-700 ${typeof v === "number" ? "text-right tabular-nums" : ""}`}
                        >
                          {formatar(v)}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
              {filtradas.length > 0 && totais.some((t) => t !== null) && (
                <tfoot className="sticky bottom-0">
                  <tr className="bg-indigo-50 font-semibold text-[#32307B]">
                    {totais.map((t, i) => (
                      <td key={i} className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                        {i === 0 && t === null ? "Total" : t === null ? "" : formatar(t)}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
            {filtradas.length > LINHAS_NA_TELA && (
              <p className="px-4 py-3 text-center text-xs text-gray-500">
                Mostrando as primeiras {LINHAS_NA_TELA.toLocaleString("pt-BR")} linhas na tela. Use o filtro ou o Excel
                para ver todas.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
