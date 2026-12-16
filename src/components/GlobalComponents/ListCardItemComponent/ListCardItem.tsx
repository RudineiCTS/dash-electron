import { FiAlertTriangle } from "react-icons/fi";

export type ItensProps = {
  id: number;
  idItem:number;
  nomeItem: string;
  isValido:boolean | string;
  qtdItens?: number;
  /** alteração ainda não gravada: 'add' = vai entrar, 'remove' = vai sair ao salvar */
  pendente?: "add" | "remove";
};


type ListCardItemProps = {
  NomeItens:string;
  itens?: ItensProps[];
  onAdicionar?: () => void;
  /** recebe o idItem do item a remover (num item marcado para remover, desfaz a marcação) */
  onRemover?: (idItem: number) => void;
  isEditable?: boolean;
};

export function ListCardItem({ NomeItens,itens, onAdicionar, onRemover,isEditable=false }: ListCardItemProps) {
  const botaoAdicionar = isEditable && onAdicionar && (
    <button
      onClick={onAdicionar}
      className="text-[--text-link] border-dashed border p-2 text-sm rounded-md cursor-pointer
        transition-colors duration-200
        hover:border-github-btn-green  hover:text-github-btn-green-hover">
        + Adicionar
    </button>
  );

  return (
    <div className="flex flex-1 flex-col gap-2 bg-github-bg-card p-5 rounded-lg">
      {!itens || itens.length <= 0
        ? (
            <div className="flex flex-col  h-full">
              <div className="flex justify-between items-center gap-2">
                <h1>Não possui informação de {NomeItens}</h1>
                {botaoAdicionar}
              </div>
              <div className="bg-red-100 p-2 rounded-lg text-sm mt-3 text-center flex items-center justify-around border border-red-800">
                <FiAlertTriangle className="text-red-500"/>
                Não foi vinculado nenhum item para essa campanha
              </div>
            </div>
          ) :
          (
          <>
          <div className="flex justify-between mb-3">
            <span>{NomeItens} · {itens.filter((i) => i.pendente !== "remove").length}</span>
            {botaoAdicionar}
          </div>
          {itens.map((f) => (
            <div
              key={f.idItem}
              className={`flex group border rounded-md px-4 py-3 justify-between items-center text-xs relative ${
                f.pendente === "add"
                  ? "border-dashed border-[var(--gh-btn-green)]"
                  : f.pendente === "remove"
                    ? "border-dashed border-red-400 opacity-60"
                    : "border-other-border"
              }`}
            >
            <div className="flex gap-4 items-center">
              <div className="bg-other-border px-3 py-1 rounded-md">{f.idItem}</div>
              <strong className={`text-sm ${f.pendente === "remove" ? "line-through" : ""}`}>{f.nomeItem}</strong>
              {f.pendente && (
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${f.pendente === "add" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-600"}`}>
                  {f.pendente === "add" ? "NOVA · NÃO SALVA" : "SERÁ REMOVIDA"}
                </span>
              )}
              <div  className={`
                      absolute top-[-20px] right-0 p-1 ${f.isValido === 'N' ?'bg-other-redflag' : 'bg-other-greenflag' } rounded-t-lg text-white
                      opacity-0 translate-y-1 pointer-events-none
                      transition-all duration-200 ease-out
                      group-hover:opacity-100 group-hover:translate-y-0
              `}>
                  {f.isValido === 'S' ? "Contém" : "Não Contém"}
              </div>
            </div>
            <span className="flex gap-2 text-[--text-faint] items-center text-xs">

              {f.qtdItens}
              {isEditable && onRemover && (
                <button
                  onClick={() => onRemover(f.idItem)}
                  className="cursor-pointer hover:text-red-500"
                  aria-label={f.pendente === "remove" ? `Desfazer remoção de ${f.nomeItem}` : `Remover ${f.nomeItem}`}
                  title={f.pendente === "remove" ? "Desfazer remoção" : "Remover"}
                >
                  {f.pendente === "remove" ? "↺" : "x"}
                </button>
              )}
          </span>
        </div>
      ))}
      </>
          )
      }

    </div>
  );
}
