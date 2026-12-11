import dayjs from "dayjs";
import { FiCode, FiEdit2, FiList, FiPlay, FiTrash2 } from "react-icons/fi";
import { CampanhaDinamicaResumo } from "../../../interfaces/CampanhaDinamica";
import { TableComponent, TableRow } from "../../ContentGeneral/SharedGeneral/TableComponent";

const CABECALHOS = [
  { id: 0, name: "ID" },
  { id: 1, name: "Campanha" },
  { id: 2, name: "Período de apuração" },
  { id: 3, name: "Scripts" },
  { id: 4, name: "Última execução" },
  { id: 5, name: "Ações" },
];

const fmtData = (d: string | null) => (d ? dayjs(d).format("DD/MM/YYYY") : "—");

function UltimaExecucao({ c, executando }: { c: CampanhaDinamicaResumo; executando: boolean }) {
  if (executando)
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-orange-500" /> Executando…
      </span>
    );
  if (!c.dataUltimaExecucao) return <span className="text-gray-400">Nunca executada</span>;

  const ok = c.sucessoUltimaExecucao === true;
  return (
    <div className="flex flex-col gap-1" title={c.mensagemUltimaExecucao ?? undefined}>
      <span
        className={`inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${
          ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"
        }`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-emerald-500" : "bg-red-500"}`} />
        {ok ? "Sucesso" : "Erro"}
      </span>
      <span className="whitespace-nowrap text-xs text-gray-500">
        {dayjs(c.dataUltimaExecucao).format("DD/MM/YYYY HH:mm")}
        {c.usuarioUltimaExecucao && ` · ${c.usuarioUltimaExecucao}`}
      </span>
      {!ok && c.mensagemUltimaExecucao && (
        <span className="line-clamp-2 max-w-64 text-xs text-red-500">{c.mensagemUltimaExecucao}</span>
      )}
    </div>
  );
}

function ChipScript({ rotulo, tem, onClick }: { rotulo: string; tem: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={!tem}
      onClick={onClick}
      title={tem ? `Ver o script ${rotulo.toLowerCase()}` : `Sem script ${rotulo.toLowerCase()}`}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
        tem
          ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
          : "bg-gray-100 text-gray-400 cursor-default"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${tem ? "bg-emerald-500" : "bg-gray-300"}`} />
      {rotulo}
    </button>
  );
}

const estiloAcao =
  "flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 px-3 text-xs font-semibold text-gray-600 transition-colors " +
  "hover:bg-gray-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40";

interface TabelaCampanhasDinamicasProps {
  campanhas: CampanhaDinamicaResumo[];
  loading: boolean;
  mensagemVazio: string;
  /** Campanha com uma ação em andamento (trava os botões dela). */
  ocupadoId: number | null;
  /** Campanha rodando agora; enquanto houver uma, nenhuma outra pode ser executada pela tela. */
  executandoId: number | null;
  onExecutar: (c: CampanhaDinamicaResumo) => void;
  /** Roda o script detalhado e mostra os pedidos. */
  onVerPedidos: (c: CampanhaDinamicaResumo) => void;
  onVerScript: (c: CampanhaDinamicaResumo, aba: "resultado" | "detalhado") => void;
  onEditar: (c: CampanhaDinamicaResumo) => void;
  onExcluir: (c: CampanhaDinamicaResumo) => void;
}

export function TabelaCampanhasDinamicas({
  campanhas,
  loading,
  mensagemVazio,
  ocupadoId,
  executandoId,
  onExecutar,
  onVerPedidos,
  onVerScript,
  onEditar,
  onExcluir,
}: TabelaCampanhasDinamicasProps) {
  const linhas: TableRow[] = campanhas.map((c) => {
    const temScript = c.temScriptResultado || c.temScriptDetalhado;
    const executando = executandoId === c.idCampanha;
    const ocupado = ocupadoId === c.idCampanha || executando;
    const alteracao = c.dataAlteracao ?? c.dataCadastro;
    const usuario = c.usuarioAlteracao ?? c.usuarioCadastro;

    return {
      key: c.idCampanha,
      cells: [
        <span className="font-semibold text-gray-400">{c.idCampanha}</span>,
        <div className="flex flex-col">
          <span className="font-semibold text-gray-900">{c.descricao || "—"}</span>
          {alteracao && (
            <span className="text-xs text-gray-400">
              Script alterado em {dayjs(alteracao).format("DD/MM/YYYY HH:mm")}
              {usuario && ` por ${usuario}`}
            </span>
          )}
          {!c.dinamica && (
            <span className="text-xs font-semibold text-orange-600">Não está mais marcada como dinâmica</span>
          )}
        </div>,
        c.dataInicioApuracao || c.dataFimApuracao ? (
          <span className="whitespace-nowrap">
            {fmtData(c.dataInicioApuracao)} a {fmtData(c.dataFimApuracao)}
          </span>
        ) : (
          <span className="text-gray-400">Sem período</span>
        ),
        <div className="flex flex-wrap gap-1.5">
          <ChipScript rotulo="Resultado" tem={c.temScriptResultado} onClick={() => onVerScript(c, "resultado")} />
          <ChipScript rotulo="Detalhado" tem={c.temScriptDetalhado} onClick={() => onVerScript(c, "detalhado")} />
        </div>,
        <UltimaExecucao c={c} executando={executando} />,
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={`${estiloAcao} border-[#32307B] text-[#32307B] hover:bg-indigo-50`}
            disabled={!c.temScriptResultado || ocupado || executandoId !== null}
            onClick={() => onExecutar(c)}
            title={c.temScriptResultado ? "Executar o script de resultado e gravar o resultado" : "Cadastre o script de resultado para executar"}
          >
            <FiPlay size={14} /> {executando ? "Executando…" : "Executar"}
          </button>
          <button
            type="button"
            className={estiloAcao}
            disabled={!c.temScriptDetalhado || ocupado}
            onClick={() => onVerPedidos(c)}
            title={c.temScriptDetalhado ? "Rodar o script detalhado e ver os pedidos (só leitura)" : "Sem script detalhado"}
          >
            <FiList size={14} /> Pedidos
          </button>
          <button
            type="button"
            className={estiloAcao}
            disabled={!temScript || ocupado}
            onClick={() => onVerScript(c, c.temScriptResultado ? "resultado" : "detalhado")}
            title="Ver o script que está rodando"
          >
            <FiCode size={14} /> Ver script
          </button>
          <button
            type="button"
            className={estiloAcao}
            disabled={ocupado}
            onClick={() => onEditar(c)}
            title={temScript ? "Editar os scripts" : "Cadastrar os scripts"}
          >
            <FiEdit2 size={14} /> {temScript ? "Editar" : "Cadastrar"}
          </button>
          <button
            type="button"
            className={`${estiloAcao} hover:border-red-200 hover:bg-red-50 hover:text-red-600`}
            disabled={!temScript || ocupado}
            onClick={() => onExcluir(c)}
            title="Excluir os scripts da campanha"
            aria-label={`Excluir os scripts da campanha ${c.idCampanha}`}
          >
            <FiTrash2 size={14} />
          </button>
        </div>,
      ],
    };
  });

  return (
    <div className="overflow-x-auto">
      <TableComponent listHeaders={CABECALHOS} rows={linhas} loading={loading} mensagemVazio={mensagemVazio} />
    </div>
  );
}
