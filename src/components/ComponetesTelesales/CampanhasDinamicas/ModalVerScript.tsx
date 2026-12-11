import { useState } from "react";
import { FiCheck, FiCopy, FiEdit2, FiX } from "react-icons/fi";
import { CampanhaDinamica, TipoScriptDinamico } from "../../../interfaces/CampanhaDinamica";

const ABAS: { id: TipoScriptDinamico; rotulo: string; descricao: string }[] = [
  { id: "resultado", rotulo: "Resultado", descricao: "Apaga e regrava tblCampanhaTelevendasResultado (valor do relatório)." },
  { id: "detalhado", rotulo: "Detalhado", descricao: "Pedidos considerados na apuração." },
];

interface ModalVerScriptProps {
  campanha: CampanhaDinamica;
  abaInicial: TipoScriptDinamico;
  onEditar: () => void;
  onClose: () => void;
}

/** Mostra os scripts salvos da campanha (só leitura), com cópia. */
export function ModalVerScript({ campanha, abaInicial, onEditar, onClose }: ModalVerScriptProps) {
  const [aba, setAba] = useState<TipoScriptDinamico>(abaInicial);
  const [copiado, setCopiado] = useState(false);
  const script = aba === "resultado" ? campanha.scriptResultado : campanha.scriptDetalhado;
  const info = ABAS.find((a) => a.id === aba)!;

  async function copiar() {
    await navigator.clipboard.writeText(script);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1500);
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-4" onClick={onClose}>
      <div
        className="flex max-h-[90vh] w-full max-w-5xl flex-col gap-4 rounded-xl bg-other-card p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-widest text-other-muted">
              Campanha {campanha.idCampanha}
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
          <div className="flex gap-2">
            {ABAS.map((a) => {
              const ativo = a.id === aba;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setAba(a.id)}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                    ativo ? "bg-[#32307B] text-white" : "bg-indigo-50 text-[#32307B] hover:bg-indigo-100"
                  }`}
                >
                  {a.rotulo}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={copiar}
              disabled={!script}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 px-3 text-xs font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
            >
              {copiado ? <FiCheck size={14} /> : <FiCopy size={14} />} {copiado ? "Copiado" : "Copiar"}
            </button>
            <button
              type="button"
              onClick={onEditar}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-[#32307B] px-3 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
            >
              <FiEdit2 size={14} /> Editar
            </button>
          </div>
        </div>

        <p className="-mt-1 text-xs text-other-muted">{info.descricao}</p>

        {script ? (
          <pre className="min-h-64 flex-1 overflow-auto rounded-lg bg-gray-900 p-4 font-mono text-xs leading-relaxed text-gray-100">
            {script}
          </pre>
        ) : (
          <div className="flex min-h-40 items-center justify-center rounded-lg border border-dashed border-gray-300 text-sm text-gray-400">
            Nenhum script {info.rotulo.toLowerCase()} cadastrado.
          </div>
        )}
      </div>
    </div>
  );
}
