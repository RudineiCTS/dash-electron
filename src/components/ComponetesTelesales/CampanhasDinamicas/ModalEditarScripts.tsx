import { useState } from "react";
import { FiAlertTriangle, FiX } from "react-icons/fi";
import { CampanhaDinamica } from "../../../interfaces/CampanhaDinamica";
import { problemaFaltantes, problemaIds } from "../../../utils/scriptCampanhaDinamica";

interface ModalEditarScriptsProps {
  campanha: CampanhaDinamica;
  /** Script de faltantes salvo ("" se não tem); null se não deu para carregar (campo travado). */
  scriptFaltantes: string | null;
  erroFaltantes: string;
  salvando: boolean;
  erro: string;
  onSalvar: (scriptResultado: string, scriptDetalhado: string, scriptFaltantes: string | null) => void;
  onClose: () => void;
}

function CampoScript({
  rotulo,
  ajuda,
  valor,
  onChange,
  aviso,
  desabilitado,
  placeholder = "Cole aqui o script…",
}: {
  rotulo: string;
  ajuda: string;
  valor: string;
  onChange: (v: string) => void;
  aviso: string | null;
  desabilitado: boolean;
  placeholder?: string;
}) {
  return (
    <label className="flex min-h-0 flex-1 flex-col gap-1.5">
      <span className="text-sm font-bold text-other-text">{rotulo}</span>
      <span className="text-xs text-other-muted">{ajuda}</span>
      <textarea
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        disabled={desabilitado}
        spellCheck={false}
        placeholder={placeholder}
        className={`min-h-40 flex-1 resize-none rounded-lg border bg-gray-900 p-3 font-mono text-xs leading-relaxed text-gray-100 outline-none
                    focus:border-[#32307B] disabled:opacity-60 ${aviso ? "border-red-400" : "border-gray-300"}`}
      />
      {aviso && (
        <span className="flex items-center gap-1.5 text-xs font-medium text-red-500">
          <FiAlertTriangle size={13} /> {aviso}
        </span>
      )}
    </label>
  );
}

/** Cadastra/edita os scripts da campanha dinâmica: resultado, detalhado e faltantes. */
export function ModalEditarScripts({
  campanha,
  scriptFaltantes,
  erroFaltantes,
  salvando,
  erro,
  onSalvar,
  onClose,
}: ModalEditarScriptsProps) {
  const [resultado, setResultado] = useState(campanha.scriptResultado);
  const [detalhado, setDetalhado] = useState(campanha.scriptDetalhado);
  const [faltantes, setFaltantes] = useState(scriptFaltantes ?? "");

  const faltantesDisponivel = scriptFaltantes !== null;
  const alterado =
    resultado !== campanha.scriptResultado ||
    detalhado !== campanha.scriptDetalhado ||
    (faltantesDisponivel && faltantes !== scriptFaltantes);
  const avisoResultado = problemaIds(resultado, campanha.idCampanha, true);
  const avisoDetalhado = problemaIds(detalhado, campanha.idCampanha, false);
  const avisoFaltantes = faltantesDisponivel ? problemaFaltantes(faltantes, campanha.idCampanha) : erroFaltantes || null;
  const podeSalvar =
    alterado &&
    resultado.trim() !== "" &&
    !avisoResultado &&
    !avisoDetalhado &&
    !(faltantesDisponivel && avisoFaltantes) &&
    !salvando;

  function fechar() {
    if (salvando) return;
    if (alterado && !window.confirm("Há alterações não salvas nos scripts. Descartá-las?")) return;
    onClose();
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-4">
      <div className="flex h-[90vh] w-full max-w-6xl flex-col gap-4 rounded-xl bg-other-card p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-widest text-other-muted">
              Campanha {campanha.idCampanha} · {campanha.temScriptResultado ? "editar scripts" : "cadastrar scripts"}
            </span>
            <h2 className="text-lg font-extrabold text-other-text">{campanha.descricao || "Sem descrição"}</h2>
          </div>
          <button
            onClick={fechar}
            aria-label="Fechar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--btn-secondary-border)] text-other-muted transition-colors hover:bg-[var(--btn-secondary-hover-bg)] cursor-pointer"
          >
            <FiX size={16} />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-2">
          <CampoScript
            rotulo="Script do resultado (obrigatório)"
            ajuda={`Apaga e regrava tblCampanhaTelevendasResultado da campanha ${campanha.idCampanha}.`}
            valor={resultado}
            onChange={setResultado}
            aviso={avisoResultado}
            desabilitado={salvando}
          />
          <div className="flex min-h-0 flex-col gap-4">
            <CampoScript
              rotulo="Script detalhado (pedidos)"
              ajuda="Devolve os pedidos considerados na apuração."
              valor={detalhado}
              onChange={setDetalhado}
              aviso={avisoDetalhado}
              desabilitado={salvando}
            />
            <CampoScript
              rotulo="Script de faltantes (opcional)"
              ajuda="Card “Falta para positivar” do web: recebe @IDPessoaTelevendas e devolve uma linha por cliente (IDCliente, NomeCliente, QtdeMarcasFaltantes, MarcasFaltantes…). Vazio tira o card."
              valor={faltantes}
              onChange={setFaltantes}
              aviso={avisoFaltantes}
              desabilitado={salvando || !faltantesDisponivel}
              placeholder={faltantesDisponivel ? undefined : "Não foi possível carregar o script de faltantes."}
            />
          </div>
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
            onClick={() => onSalvar(resultado, detalhado, faltantesDisponivel ? faltantes : null)}
            disabled={!podeSalvar}
            className="h-10 rounded-lg bg-[#32307B] px-5 text-sm font-semibold text-white hover:opacity-90 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
          >
            {salvando ? "Salvando…" : "Salvar scripts"}
          </button>
        </div>
      </div>
    </div>
  );
}
