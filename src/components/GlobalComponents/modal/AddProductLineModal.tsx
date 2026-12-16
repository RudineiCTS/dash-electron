import { useState } from "react";
import { FiX } from "react-icons/fi";
import { useValorParametros } from "../../../hook/useValorParametros";
import { ValorParametro } from "../../../interfaces/ValorParametro";

interface AddProductLineModalProps {
  /** ids das linhas já na lista (gravadas ou pendentes), para não oferecer de novo */
  linkedIds: number[];
  /** inclui a linha na lista da tela (só grava no banco ao clicar em Salvar) */
  onAdd: (idProductLine: number, name: string, contem: "S" | "N") => void;
  onClose: () => void;
}

export function AddProductLineModal({ linkedIds, onAdd, onClose }: AddProductLineModalProps) {
  const { termo, setTermo, opcoes, loading, error } = useValorParametros("Linha");
  const [contem, setContem] = useState<"S" | "N">("S");

  const disponiveis = opcoes.filter((o) => !linkedIds.includes(o.idValor));

  function handleAdd(opcao: ValorParametro) {
    onAdd(opcao.idValor, opcao.descricaoValor, contem);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-4">
      <div className="flex w-full max-w-lg flex-col gap-4 rounded-xl bg-other-card p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <h2 className="text-lg font-extrabold text-other-text">Adicionar linha de produto</h2>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--btn-secondary-border)] text-other-muted transition-colors hover:bg-[var(--btn-secondary-hover-bg)] cursor-pointer"
          >
            <FiX size={16} />
          </button>
        </div>

        <input
          autoFocus
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          placeholder="Buscar por ID ou descrição da linha"
          className="rounded-md border border-other-border bg-transparent px-3 py-2 text-sm text-other-text outline-none focus:border-[var(--gh-btn-green)]"
        />

        <div className="flex items-center gap-4 text-sm text-other-text">
          <span className="text-other-muted">Vincular como:</span>
          <label className="flex items-center gap-1 cursor-pointer">
            <input type="radio" checked={contem === "S"} onChange={() => setContem("S")} />
            Contém
          </label>
          <label className="flex items-center gap-1 cursor-pointer">
            <input type="radio" checked={contem === "N"} onChange={() => setContem("N")} />
            Não contém
          </label>
        </div>

        <div className="flex max-h-72 flex-col overflow-y-auto rounded-md border border-other-border">
          {!termo.trim() ? (
            <p className="p-4 text-center text-sm text-other-muted">Digite para buscar uma linha.</p>
          ) : loading ? (
            <p className="p-4 text-center text-sm text-other-muted">Buscando...</p>
          ) : error ? (
            <p className="p-4 text-center text-sm text-red-500">{error}</p>
          ) : disponiveis.length === 0 ? (
            <p className="p-4 text-center text-sm text-other-muted">Nenhuma linha encontrada.</p>
          ) : (
            disponiveis.map((opcao) => (
              <button
                key={opcao.idValor}
                onClick={() => handleAdd(opcao)}
                className="flex items-center gap-3 border-b border-other-border px-4 py-2 text-left text-sm text-other-text last:border-b-0 hover:bg-[var(--btn-secondary-hover-bg)] cursor-pointer"
              >
                <span className="rounded-md bg-other-border px-2 py-0.5 text-xs">{opcao.idValor}</span>
                <span className="flex-1">{opcao.descricaoValor}</span>
              </button>
            ))
          )}
        </div>

        <p className="text-xs text-other-muted">A linha só é gravada na campanha ao clicar em Salvar.</p>
      </div>
    </div>
  );
}
