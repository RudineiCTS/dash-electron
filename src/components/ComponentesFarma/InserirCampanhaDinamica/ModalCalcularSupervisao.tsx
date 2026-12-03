import { PreviaConsolidacao } from "../../../utils/consolidarSupervisao";

const moeda = (valor: number) => valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

interface ModalCalcularSupervisaoProps {
  previa: PreviaConsolidacao;
  onSomar: () => void;
  onSobrescrever: () => void;
  onCancelar: () => void;
}

/** Aparece quando supervisores ou gerentes já têm valor: pergunta se o cálculo soma ao que existe ou substitui. */
export function ModalCalcularSupervisao({ previa, onSomar, onSobrescrever, onCancelar }: ModalCalcularSupervisaoProps) {
  const qtdSup = previa.supervisoresComValor.length;
  const qtdGer = previa.gerentesComValor.length;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-4">
      <div className="flex w-full max-w-lg flex-col gap-4 rounded-xl bg-other-card p-6 shadow-2xl">
        <h2 className="text-lg font-extrabold text-other-text">Já existe valor na supervisão</h2>

        <div className="flex flex-col gap-1 rounded-lg bg-other-bg px-4 py-3 text-sm text-other-text">
          {qtdSup > 0 && (
            <span>
              <strong>{qtdSup}</strong> {qtdSup === 1 ? "supervisor já tem" : "supervisores já têm"} valor apurado (total{" "}
              <strong>{moeda(previa.totalSupervisores)}</strong>).
            </span>
          )}
          {qtdGer > 0 && (
            <span>
              <strong>{qtdGer}</strong> {qtdGer === 1 ? "gerente já tem" : "gerentes já têm"} valor apurado (total{" "}
              <strong>{moeda(previa.totalGerentes)}</strong>).
            </span>
          )}
        </div>

        <p className="text-sm text-other-muted">
          O cálculo soma a equipe de cada supervisor e, depois, os supervisores e as Grandes Contas de cada gerente. O que
          você quer fazer com o valor que já está lá?
        </p>

        <ul className="flex flex-col gap-1.5 text-xs text-other-muted">
          <li>
            <strong className="text-other-text">Somar:</strong> valor atual + valor calculado da equipe. Use se o valor atual é de
            venda própria do supervisor, que ainda não foi somada à equipe.
          </li>
          <li>
            <strong className="text-other-text">Sobrescrever:</strong> troca pelo valor calculado da equipe. Use se o valor atual já
            vem consolidado, para não contar duas vezes.
          </li>
        </ul>

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onCancelar}
            className="h-10 rounded-lg border border-other-border px-4 text-sm font-semibold text-other-text transition-colors hover:bg-other-hoverbg cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onSobrescrever}
            className="h-10 rounded-lg border border-[#32307B] px-4 text-sm font-semibold text-[#32307B] transition-colors hover:bg-[#32307B]/5 cursor-pointer"
          >
            Sobrescrever
          </button>
          <button
            type="button"
            onClick={onSomar}
            className="h-10 rounded-lg bg-[#32307B] px-4 text-sm font-semibold text-white transition-[filter] hover:brightness-110 active:brightness-95 cursor-pointer"
          >
            Somar ao valor atual
          </button>
        </div>
      </div>
    </div>
  );
}
