import { useMemo, useState } from "react";
import dayjs from "dayjs";
import { FiPlus, FiRefreshCw, FiSearch } from "react-icons/fi";
import { NavegadorCompetencia } from "../components/ComponentesFarma/CampanhasMes/NavegadorCompetencia";
import { ModalIncluirCampanha } from "../components/ComponetesTelesales/CampanhasDinamicas/ModalIncluirCampanha";
import { ModalPedidosDetalhado } from "../components/ComponetesTelesales/CampanhasDinamicas/ModalPedidosDetalhado";
import { ModalConfirmarExecucao } from "../components/ComponetesTelesales/CampanhasDinamicas/ModalConfirmarExecucao";
import { ModalEditarScripts } from "../components/ComponetesTelesales/CampanhasDinamicas/ModalEditarScripts";
import { ModalVerScript } from "../components/ComponetesTelesales/CampanhasDinamicas/ModalVerScript";
import { TabelaCampanhasDinamicas } from "../components/ComponetesTelesales/CampanhasDinamicas/TabelaCampanhasDinamicas";
import { useCampanhasDinamicas } from "../hook/useCampanhasDinamicas";
import { CampanhaDinamicaResumo } from "../interfaces/CampanhaDinamica";

type Filtro = "" | "com" | "sem";

export function CampanhasDinamicas() {
  const [competencia, setCompetencia] = useState(() => dayjs().format("YYYY-MM"));
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("");
  const h = useCampanhasDinamicas(competencia, setCompetencia);
  const [pedidosDe, setPedidosDe] = useState<CampanhaDinamicaResumo | null>(null);

  const comScript = h.campanhas.filter((c) => c.temScriptResultado).length;
  const termo = busca.trim().toLowerCase();
  const filtradas = useMemo(
    () =>
      h.campanhas.filter(
        (c) =>
          (filtro === "" || (filtro === "com") === c.temScriptResultado) &&
          (!termo || String(c.idCampanha).includes(termo) || c.descricao.toLowerCase().includes(termo))
      ),
    [h.campanhas, filtro, termo]
  );

  function handleExcluir(c: CampanhaDinamicaResumo) {
    const confirmado = window.confirm(
      `Excluir os scripts da campanha ${c.idCampanha} · ${c.descricao}?\n\n` +
        "Os scripts de resultado e detalhado serão apagados e não dá para desfazer.\n" +
        "A campanha e o resultado já gravado em tblCampanhaTelevendasResultado não são alterados."
    );
    if (confirmado) h.excluir(c);
  }

  const chips: { id: Filtro; rotulo: string; qtd: number }[] = [
    { id: "", rotulo: "Todas", qtd: h.campanhas.length },
    { id: "com", rotulo: "Com script", qtd: comScript },
    { id: "sem", rotulo: "Sem script", qtd: h.campanhas.length - comScript },
  ];

  return (
    <div className="flex flex-col gap-6 p-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold text-other-text">Campanhas dinâmicas</h1>
          <p className="text-sm text-other-muted">
            Campanhas de televendas dinâmicas da competência e os scripts que apuram cada uma.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={h.abrirInclusao}
            className="flex h-14 items-center gap-2 rounded-xl bg-[#32307B] px-5 text-sm font-semibold text-white hover:opacity-90 cursor-pointer"
          >
            <FiPlus size={18} /> Nova campanha dinâmica
          </button>
          <NavegadorCompetencia
            competencia={competencia}
            onChange={setCompetencia}
            desabilitado={h.executandoId !== null}
          />
        </div>
      </header>

      {h.error && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-600">
          {h.error}
          <button type="button" onClick={h.retry} className="font-semibold underline cursor-pointer">
            Tentar novamente
          </button>
        </div>
      )}

      {h.mensagem && (
        <p className={`-mb-2 text-sm font-medium ${h.mensagem.tipo === "ok" ? "text-green-600" : "text-red-500"}`}>
          {h.mensagem.texto}
        </p>
      )}

      <section className="flex flex-col overflow-hidden rounded-xl border border-other-border bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            {chips.map((chip) => {
              const ativo = filtro === chip.id;
              return (
                <button
                  key={chip.rotulo}
                  type="button"
                  onClick={() => setFiltro(chip.id)}
                  className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                    ativo ? "bg-[#32307B] text-white" : "bg-indigo-50 text-[#32307B] hover:bg-indigo-100"
                  }`}
                >
                  {chip.rotulo}
                  <span className={`text-xs ${ativo ? "text-white/70" : "text-[#32307B]/60"}`}>{chip.qtd}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <label className="flex h-11 w-72 items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 focus-within:border-[#32307B]">
              <FiSearch size={15} className="text-gray-400" />
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar por ID ou descrição"
                className="w-full bg-transparent text-sm text-gray-700 outline-none placeholder:text-gray-400"
              />
            </label>
            <button
              type="button"
              onClick={h.retry}
              disabled={h.loading}
              title="Recarregar"
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50
                         disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <FiRefreshCw size={15} />
            </button>
          </div>
        </div>

        <TabelaCampanhasDinamicas
          campanhas={filtradas}
          loading={h.loading}
          mensagemVazio={
            termo || filtro ? "Nenhuma campanha encontrada para esse filtro." : "Nenhuma campanha dinâmica nessa competência."
          }
          ocupadoId={h.ocupadoId}
          executandoId={h.executandoId}
          onExecutar={h.pedirExecucao}
          onVerPedidos={setPedidosDe}
          onVerScript={h.verScript}
          onEditar={h.editar}
          onExcluir={handleExcluir}
        />
      </section>

      {h.confirmacao && (
        <ModalConfirmarExecucao
          key={h.confirmacao.campanha.idCampanha}
          confirmacao={h.confirmacao}
          onConfirmar={h.confirmarExecucao}
          onCancelar={h.cancelarExecucao}
        />
      )}
      {pedidosDe &&<ModalPedidosDetalhado campanha={pedidosDe} onClose={() => setPedidosDe(null)} />}
      {h.modal?.modo === "incluir" && (
        <ModalIncluirCampanha
          salvando={h.salvando}
          erro={h.erroModal}
          onIncluir={h.incluir}
          onClose={h.fecharModal}
        />
      )}
      {h.modal?.modo === "ver" && (
        <ModalVerScript
          campanha={h.modal.campanha}
          abaInicial={h.modal.aba}
          onEditar={h.passarParaEdicao}
          onClose={h.fecharModal}
        />
      )}
      {h.modal?.modo === "editar" && (
        <ModalEditarScripts
          key={h.modal.campanha.idCampanha}
          campanha={h.modal.campanha}
          scriptFaltantes={h.modal.scriptFaltantes}
          erroFaltantes={h.modal.erroFaltantes}
          salvando={h.salvando}
          erro={h.erroModal}
          onSalvar={h.salvar}
          onClose={h.fecharModal}
        />
      )}
    </div>
  );
}
