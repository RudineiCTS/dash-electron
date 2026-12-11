import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { FiAlertTriangle, FiCheckCircle, FiX } from "react-icons/fi";
import { CampanhaDinamica } from "../../../interfaces/CampanhaDinamica";
import { buscarCampanhaDinamica } from "../../../services/campanhaTelevendasDinamica";
import { idUnicoCitado, problemaIds } from "../../../utils/scriptCampanhaDinamica";

interface ModalIncluirCampanhaProps {
  salvando: boolean;
  erro: string;
  onIncluir: (idCampanha: number, scriptResultado: string, scriptDetalhado: string, executarDepois: boolean) => void;
  onClose: () => void;
}

type Busca =
  | { estado: "vazio" }
  | { estado: "buscando" }
  | { estado: "achou"; campanha: CampanhaDinamica }
  | { estado: "erro"; texto: string };

const fmtData = (d: string | null) => (d ? dayjs(d).format("DD/MM/YYYY") : "—");

const estiloTextarea =
  "min-h-48 flex-1 resize-none rounded-lg border bg-gray-900 p-3 font-mono text-xs leading-relaxed text-gray-100 outline-none " +
  "focus:border-[#32307B] disabled:opacity-60";

/** Inclui uma campanha dinâmica: cola o script, o ID sai do próprio script e a campanha é conferida no banco. */
export function ModalIncluirCampanha({ salvando, erro, onIncluir, onClose }: ModalIncluirCampanhaProps) {
  const [resultado, setResultado] = useState("");
  const [detalhado, setDetalhado] = useState("");
  const [idDigitado, setIdDigitado] = useState("");
  /** Enquanto o usuário não mexe no ID, ele acompanha o script. */
  const [idManual, setIdManual] = useState(false);
  const [busca, setBusca] = useState<Busca>({ estado: "vazio" });

  const idDoScript = idUnicoCitado(resultado);
  const idTexto = idManual ? idDigitado : idDoScript ? String(idDoScript) : "";
  const idCampanha = /^\d+$/.test(idTexto) ? Number(idTexto) : null;

  // confere a campanha no banco (descrição, competência, se já tem script) assim que o ID muda
  useEffect(() => {
    if (!idCampanha) {
      setBusca({ estado: "vazio" });
      return;
    }
    let cancelado = false;
    setBusca({ estado: "buscando" });
    const t = setTimeout(() => {
      buscarCampanhaDinamica(idCampanha)
        .then((campanha) => !cancelado && setBusca({ estado: "achou", campanha }))
        .catch(() => !cancelado && setBusca({ estado: "erro", texto: `Campanha ${idCampanha} não encontrada.` }));
    }, 400);
    return () => {
      cancelado = true;
      clearTimeout(t);
    };
  }, [idCampanha]);

  const avisoResultado = idCampanha ? problemaIds(resultado, idCampanha, true) : null;
  const avisoDetalhado = idCampanha ? problemaIds(detalhado, idCampanha, false) : null;
  const campanha = busca.estado === "achou" ? busca.campanha : null;
  const podeSalvar =
    !!campanha && resultado.trim() !== "" && !avisoResultado && !avisoDetalhado && !salvando;
  const alterado = resultado.trim() !== "" || detalhado.trim() !== "";

  function fechar() {
    if (salvando) return;
    if (alterado && !window.confirm("Descartar o que foi colado?")) return;
    onClose();
  }

  function incluir(executarDepois: boolean) {
    if (!campanha) return;
    if (
      campanha.temScriptResultado &&
      !window.confirm(`A campanha ${campanha.idCampanha} já tem scripts salvos. Substituir pelos que você colou?`)
    )
      return;
    // "Incluir e executar": depois de salvar abre a tela de confirmação de exclusão; nada roda antes dela.
    onIncluir(campanha.idCampanha, resultado, detalhado, executarDepois);
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-4">
      <div className="flex h-[92vh] w-full max-w-6xl flex-col gap-4 rounded-xl bg-other-card p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-extrabold text-other-text">Nova campanha dinâmica</h2>
            <p className="text-sm text-other-muted">
              Cole o script do resultado; o ID da campanha é lido do próprio script. A campanha passa a ser marcada como
              dinâmica.
            </p>
          </div>
          <button
            onClick={fechar}
            aria-label="Fechar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--btn-secondary-border)] text-other-muted transition-colors hover:bg-[var(--btn-secondary-hover-bg)] cursor-pointer"
          >
            <FiX size={16} />
          </button>
        </div>

        <div className="flex flex-wrap items-stretch gap-3">
          <label className="flex w-40 flex-col gap-1">
            <span className="text-xs font-semibold text-gray-500">ID da campanha</span>
            <input
              value={idTexto}
              onChange={(e) => {
                setIdManual(true);
                setIdDigitado(e.target.value.replace(/\D/g, ""));
              }}
              disabled={salvando}
              placeholder="Lido do script"
              className="h-10 rounded-lg border border-gray-200 px-3 text-sm font-semibold text-gray-800 outline-none focus:border-[#32307B]"
            />
          </label>

          <div className="flex min-w-72 flex-1 items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 px-4 py-2 text-sm">
            {busca.estado === "vazio" && (
              <span className="text-gray-400">
                {resultado.trim() ? "Não achei um único ID de campanha no script; informe o ID." : "Aguardando o script…"}
              </span>
            )}
            {busca.estado === "buscando" && <span className="text-gray-400">Procurando a campanha…</span>}
            {busca.estado === "erro" && (
              <span className="flex items-center gap-1.5 font-medium text-red-500">
                <FiAlertTriangle size={14} /> {busca.texto}
              </span>
            )}
            {campanha && (
              <div className="flex flex-col">
                <span className="flex items-center gap-1.5 font-semibold text-gray-900">
                  <FiCheckCircle size={14} className="text-emerald-600" /> {campanha.descricao || "Sem descrição"}
                </span>
                <span className="text-xs text-gray-500">
                  Competência {fmtData(campanha.dataCompetencia)} · apuração {fmtData(campanha.dataInicioApuracao)} a{" "}
                  {fmtData(campanha.dataFimApuracao)}
                  {campanha.dinamica && " · já é dinâmica"}
                  {campanha.temScriptResultado && (
                    <span className="font-semibold text-orange-600"> · já tem scripts (serão substituídos)</span>
                  )}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-2">
          <label className="flex min-h-0 flex-col gap-1.5">
            <span className="text-sm font-bold text-other-text">Script do resultado (obrigatório)</span>
            <span className="text-xs text-other-muted">Apaga e regrava tblCampanhaTelevendasResultado da campanha.</span>
            <textarea
              value={resultado}
              onChange={(e) => setResultado(e.target.value)}
              disabled={salvando}
              spellCheck={false}
              autoFocus
              placeholder="Cole aqui o script do resultado…"
              className={`${estiloTextarea} ${avisoResultado ? "border-red-400" : "border-gray-300"}`}
            />
            {avisoResultado && (
              <span className="flex items-center gap-1.5 text-xs font-medium text-red-500">
                <FiAlertTriangle size={13} /> {avisoResultado}
              </span>
            )}
          </label>
          <label className="flex min-h-0 flex-col gap-1.5">
            <span className="text-sm font-bold text-other-text">Script detalhado (pedidos)</span>
            <span className="text-xs text-other-muted">Opcional. Devolve os pedidos considerados na apuração.</span>
            <textarea
              value={detalhado}
              onChange={(e) => setDetalhado(e.target.value)}
              disabled={salvando}
              spellCheck={false}
              placeholder="Cole aqui o script detalhado…"
              className={`${estiloTextarea} ${avisoDetalhado ? "border-red-400" : "border-gray-300"}`}
            />
            {avisoDetalhado && (
              <span className="flex items-center gap-1.5 text-xs font-medium text-red-500">
                <FiAlertTriangle size={13} /> {avisoDetalhado}
              </span>
            )}
          </label>
        </div>

        {erro && <p className="text-sm font-medium text-red-500">{erro}</p>}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={fechar}
            disabled={salvando}
            className="h-10 rounded-lg border border-gray-200 px-4 text-sm font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer disabled:opacity-40"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => incluir(false)}
            disabled={!podeSalvar}
            className="h-10 rounded-lg border border-[#32307B] px-4 text-sm font-semibold text-[#32307B] hover:bg-indigo-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
          >
            {salvando ? "Salvando…" : "Incluir"}
          </button>
          <button
            type="button"
            onClick={() => incluir(true)}
            disabled={!podeSalvar}
            className="h-10 rounded-lg bg-[#32307B] px-5 text-sm font-semibold text-white hover:opacity-90 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
          >
            Incluir e executar
          </button>
        </div>
      </div>
    </div>
  );
}
