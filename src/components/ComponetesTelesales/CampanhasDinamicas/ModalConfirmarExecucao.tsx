import { useState } from "react";
import dayjs from "dayjs";
import { FiAlertTriangle, FiTrash2, FiX } from "react-icons/fi";
import { ConfirmacaoExecucao } from "../../../hook/useCampanhasDinamicas";
import { formatCurrency } from "../../../utils/formateCurrency";
import { comandoExclusao } from "../../../utils/scriptCampanhaDinamica";

interface ModalConfirmarExecucaoProps {
  confirmacao: ConfirmacaoExecucao;
  onConfirmar: () => void;
  onCancelar: () => void;
}

/**
 * Confirmação obrigatória antes de executar: mostra o DELETE (sempre com o WHERE da campanha) e o que está gravado
 * hoje, e só libera depois de digitar o ID da campanha.
 */
export function ModalConfirmarExecucao({ confirmacao, onConfirmar, onCancelar }: ModalConfirmarExecucaoProps) {
  const { campanha, atual, erro } = confirmacao;
  const [digitado, setDigitado] = useState("");
  const confere = digitado.trim() === String(campanha.idCampanha);
  const podeConfirmar = confere && !!atual && !erro;
  const comando = atual?.comandoExclusao ?? comandoExclusao(campanha.idCampanha);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 px-4">
      <div className="flex w-full max-w-2xl flex-col gap-5 rounded-xl bg-other-card p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
              <FiTrash2 size={18} />
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-extrabold text-other-text">Confirmar exclusão do resultado</h2>
              <p className="text-sm text-other-muted">
                Campanha <span className="font-semibold text-other-text">{campanha.idCampanha}</span> ·{" "}
                {campanha.descricao || "Sem descrição"}
              </p>
            </div>
          </div>
          <button
            onClick={onCancelar}
            aria-label="Fechar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--btn-secondary-border)] text-other-muted transition-colors hover:bg-[var(--btn-secondary-hover-bg)] cursor-pointer"
          >
            <FiX size={16} />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-widest text-other-muted">1. Será apagado</span>
          <pre className="overflow-x-auto rounded-lg bg-gray-900 px-4 py-3 font-mono text-xs text-red-300">{comando}</pre>
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {erro ? (
              <span className="flex items-center gap-1.5 font-medium">
                <FiAlertTriangle size={14} /> {erro}
              </span>
            ) : !atual ? (
              "Consultando o que está gravado hoje…"
            ) : atual.linhas === 0 ? (
              "Não há resultado gravado para esta campanha; nada será apagado."
            ) : (
              <>
                <span className="font-bold">{atual.linhas.toLocaleString("pt-BR")} linhas</span> de
                tblCampanhaTelevendasResultado, premiação total{" "}
                <span className="font-bold">{formatCurrency(atual.premiacaoTotal)}</span>
                {atual.ultimoCalculo && <> , calculadas em {dayjs(atual.ultimoCalculo).format("DD/MM/YYYY HH:mm")}</>}.
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold uppercase tracking-widest text-other-muted">2. Em seguida</span>
          <p className="text-sm text-other-text">
            Roda o script de resultado salvo e grava o novo resultado. Tudo numa transação: se o script der erro, o
            DELETE é desfeito e o resultado atual continua como está.
          </p>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-other-text">
            Para confirmar, digite o ID da campanha: <span className="font-mono">{campanha.idCampanha}</span>
          </span>
          <input
            value={digitado}
            onChange={(e) => setDigitado(e.target.value.replace(/\D/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && podeConfirmar && onConfirmar()}
            autoFocus
            inputMode="numeric"
            placeholder={String(campanha.idCampanha)}
            className={`h-11 rounded-lg border px-3 font-mono text-sm outline-none ${
              digitado && !confere ? "border-red-400" : "border-gray-300 focus:border-red-500"
            }`}
          />
        </label>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancelar}
            className="h-10 rounded-lg border border-gray-200 px-4 text-sm font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirmar}
            disabled={!podeConfirmar}
            className="flex h-10 items-center gap-2 rounded-lg bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
          >
            <FiTrash2 size={15} /> Apagar e executar
          </button>
        </div>
      </div>
    </div>
  );
}
