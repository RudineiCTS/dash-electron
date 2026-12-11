import { useEffect, useMemo, useState } from "react";
import { Menu, X } from "lucide-react";
import dayjs from "dayjs";
import "dayjs/locale/pt-br";
import MetaSelectionHeader from "../components/FieldSelectComponent";
import { HeaderComponent } from "../components/Header";
import { CenarioCopyPanel, Cenario, CopiaCenarioForm } from "../components/ContentGeneral/CopiaCenarios";
import { CommissionScenarioProvider, useCommissionScenario } from "../context/CommissionScenarioContext";
import { ImportarValores } from "../components/ContentGeneral/ImportarValores";
import { LinhaPreview } from "../components/ContentGeneral/SharedGeneral/PreviewTableImportacao";
import { RodapeMetas } from "../components/ContentGeneral/SharedGeneral/RodapeMetas";
import { ConsultaMetasKpi } from "../components/ContentGeneral/ConsultaMetasKpi";
import { TimeTelevendasPainel } from "../components/ContentGeneral/TimeTelevendasPainel";
import { capturaMesEscolhido, competenciaAtual } from "../utils/gerarMeses";
import { ResumoMetasTelevendas } from "../interfaces/ResumoMetaTotalizador";
import { SideBar } from "../components/SideBar";
import { KpiItem, KpiSideBarPanel } from "../components/ContentGeneral/SharedGeneral/KpiSideBarPanel";
import { ParametrosMetaKpi } from "../components/ContentGeneral/ParametrosMetaKpi";
import { ModalDetalheKpi, SIDEBAR_PARA_SECAO_KPI } from "../components/ContentGeneral/SharedGeneral/ModalDetalheKpi";
import { usePermissoes } from "../hook/usePermissoes";

dayjs.locale("pt-br");

interface TabItem {
  id: number;
  label: string;
}
export const META_TABS: TabItem[] = [
  { id: 1, label: "Copiar cenário" },
  { id: 2, label: "Importar valores" },
  { id: 3, label: "Visualizar metas" },
  { id: 4, label: "Comissão KPI" },
  { id: 5, label: "Time televendas" },
  { id: 6, label: "Supervisor / Gerente" },
  { id: 7, label: "Histórico" },
];

export function General(){
    return (
        <CommissionScenarioProvider>
            <GeneralContent />
        </CommissionScenarioProvider>
    )
}

function GeneralContent(){
    const { podeUsarAba } = usePermissoes();
    // abre na primeira aba liberada para o perfil (perfil 2 só enxerga Importar valores e Visualizar metas)
    const [tabSelect, setTabSelect] = useState<TabItem>(
        () => META_TABS.find((tab) => podeUsarAba(tab.id)) ?? META_TABS[0]
    )
    // a competência sempre abre no mês atual (a data fim acompanha, como se o usuário tivesse escolhido o mês)
    const [competencia, setCompetencia] = useState<string>(() => competenciaAtual());
    const [dataCometencia, setDataCompetencia] = useState<string | null>(
        () => capturaMesEscolhido(competenciaAtual())?.dataFim ?? null
    );
    const [tipoPessoa, setTipoPessoa] = useState<string>("SAC");
    const [linhasImportadas, setLinhasImportadas] = useState<LinhaPreview[]>([]);
    const [cenarioSelecionado, setCenarioSelecionado] = useState<Cenario | null>(null);
    const [kpiSelecionadoId, setKpiSelecionadoId] = useState<number | null>(null);
    const [buscaKpi, setBuscaKpi] = useState<string>("");
    const [reloadTokenKpi, setReloadTokenKpi] = useState(0);
    const [modalKpiAberto, setModalKpiAberto] = useState(false);
    const [secaoModalKpi, setSecaoModalKpi] = useState<string | null>(null);
    const [mobileOpen, setMobileOpen] = useState(false);
    const { scenarios, loading, error, copying, copyError, copyScenario, refetch } = useCommissionScenario();

    // fecha o menu hambúrguer com Esc
    useEffect(() => {
        if (!mobileOpen) return;
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [mobileOpen]);

    const cenarios: Cenario[] = useMemo(
        () =>
            scenarios.map((s) => ({
                id: s.idScenario,
                descricao: s.scenarioDescription ?? `Cenário #${s.idScenario}`,
                dataInicio: s.startDate ?? "",
                dataFim: s.endDate ?? "",
                situacao: s.periodCompetenceStatusDescription ?? "-",
                vendedores: s.sellerCount,
                idPeridoCompetencia: s.idPeriodCompetence,
            })),
        [scenarios]
    );

    // Período da competência do cabeçalho: o que começa e termina no mês (ex.: 108 = só dezembro);
    // sem ele, o mais recente que termina no mês (ex.: 109 = outubro a dezembro).
    const idPeriodoDaCompetencia = useMemo(() => {
        const mes = dataCometencia?.slice(0, 7);
        if (!mes) return null;
        const terminaNoMes = scenarios
            .filter((s) => s.endDate?.slice(0, 7) === mes)
            .sort((a, b) => b.idPeriodCompetence - a.idPeriodCompetence);
        const doMes = terminaNoMes.find((s) => s.startDate?.slice(0, 7) === mes);
        return (doMes ?? terminaNoMes[0])?.idPeriodCompetence ?? null;
    }, [scenarios, dataCometencia]);
    const cenarioDaCompetencia = useMemo(
        () => scenarios.find((s) => s.idPeriodCompetence === idPeriodoDaCompetencia)?.idScenario ?? null,
        [scenarios, idPeriodoDaCompetencia]
    );

    async function handleCopiar(form: CopiaCenarioForm) {
        return await copyScenario({
            sourceScenarioId: form.sourceScenarioId,
            newScenarioId: form.newScenarioId,
            newPeriodCompetenceId: form.newPeriodCompetenceId,
            description: form.description,
            startDate: form.startDate,
            endDate: form.endDate,
        });
    }
    const handleAlteraCompetencia =(e:string)=>{
        setCompetencia(e);
        const data = capturaMesEscolhido(e);
        setDataCompetencia(data?.dataFim ?? null);
    }
    const handleRecarregarKpi = () => {
        console.log(cenarioSelecionado)
        setDataCompetencia(cenarioSelecionado?.dataFim ?? null)
    };
    const handleSelecionarKpiSidebar = (item: KpiItem) => {
        if (kpiSelecionadoId == null) return;
        setSecaoModalKpi(SIDEBAR_PARA_SECAO_KPI[item.label] ?? null);
        setModalKpiAberto(true);
    };

    return (
        <>
        <div className="flex w-full h-full ">
        {mobileOpen && (
            <div
                className="fixed inset-0 bg-black/60 z-40"
                onClick={() => setMobileOpen(false)}
            />
        )}
        <SideBar
         isMenuDefault={false}
         switchCampaign={()=>{}}
         className={`flex flex-col bg-other-card w-72 h-screen overflow-y-auto fixed top-0 left-0 z-50 shadow-xl transition-transform duration-200 ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
         }`}
        >
            <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="self-end m-3 mb-0 p-1.5 rounded-lg text-other-muted hover:bg-other-hoverbg cursor-pointer"
                aria-label="Fechar menu"
            >
                <X size={20} />
            </button>
            <KpiSideBarPanel
                subtitulo={`Campanha ${tipoPessoa} · ${competencia}`}
                buscaHabilitada={tabSelect.id === 4}
                onSelecionarKpi={(item) => {
                    setMobileOpen(false);
                    handleSelecionarKpiSidebar(item);
                }}
            />
        </SideBar>
        <div className="flex flex-col w-full min-w-0">
            <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="self-start flex items-center gap-2 m-2 px-3 py-2 rounded-lg text-sm font-semibold text-general-textStrong hover:bg-general-badgeBg cursor-pointer"
                aria-label="Abrir menu de indicadores"
            >
                <Menu size={22} />
                Indicadores
            </button>
            <HeaderComponent
                title="Parametrização "
                subTitle="Cadastro de metas Televendas"
                legends="Metas de Televendas"
                observation="Configuração e gravação de metas de comissão por competência e tipo de pessoa · substitui o script manual"
            />
            <div className="mx-3 flex flex-col gap-4 h-full min-w-0">
                <div className="bg-white flex flex-col gap-6 min-w-0">
                    <MetaSelectionHeader
                        competencia={competencia}
                        tipoPessoa={tipoPessoa}
                        onCompetenciaChange={(e)=>handleAlteraCompetencia(e)}
                        buscaKpi={buscaKpi}
                        onBuscaKpiChange={setBuscaKpi}
                        buscaHabilitada={tabSelect.id === 4}
                        onRecarregar={handleRecarregarKpi}
                    />
                    <nav className="flex flex-nowrap items-center gap-2 border-b border-general-border px-6 py-2.5 justify-between min-w-0 overflow-x-auto [&>*]:shrink-0 [&::-webkit-scrollbar]:h-1">
                        {META_TABS.map((tab) => {
                            const isActive = tab.id === tabSelect?.id;
                            const liberada = podeUsarAba(tab.id);
                            return (
                            <button
                                key={tab.id}
                                onClick={() => liberada && setTabSelect(tab)}
                                disabled={!liberada}
                                title={liberada ? undefined : "Sem permissão para esta aba"}
                                className={`flex items-center gap-2 border-b-2 px-2.5 py-2 ${
                                isActive ? "border-general-orange" : "border-transparent"
                                } ${liberada ? "" : "opacity-40 cursor-not-allowed"}`}
                            >
                                <span
                                className={`flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold ${
                                    isActive
                                    ? "bg-general-indigo text-white"
                                    : "bg-general-badgeBg text-general-textMuted"
                                }`}
                                >
                                {tab.id}
                                </span>
                                <span
                                className={`text-sm ${
                                    isActive ? "font-bold text-general-textStrong" : "font-medium text-general-textMuted"
                                }`}
                                >
                                {tab.label}
                                </span>
                            </button>
                            );
                        })}
                    </nav>
                </div>
                {
                    tabSelect.id === 1 ? (
                        loading ? (
                            <p className="text-sm text-general-textMuted py-6 text-center">Carregando cenários...</p>
                        ) : error ? (
                            <p className="text-sm text-red-500 py-6 text-center">{error}</p>
                        ) : (
                            <CenarioCopyPanel
                                cenarios={cenarios}
                                onCopiar={handleCopiar}
                                copiando={copying}
                                erroCopia={copyError}
                                onCenarioSelecionado={setCenarioSelecionado}
                            />
                        )
                    ): tabSelect.id === 2 ?(
                        <ImportarValores
                            linhas={linhasImportadas}
                            onLinhasChange={setLinhasImportadas}
                            cenarios={scenarios}
                            periodoSugeridoId={cenarioSelecionado?.idPeridoCompetencia ?? null}
                            onMetasImportadas={refetch}
                        />
                    ): tabSelect.id === 3?(
                        <ConsultaMetasKpi
                            // remonta quando o período muda (cenários carregam depois, ou troca de competência)
                            key={idPeriodoDaCompetencia ?? "sem-periodo"}
                            idPeriodoInicial={idPeriodoDaCompetencia}
                        />
                    ): tabSelect.id === 4 ?(
                        <ParametrosMetaKpi
                            dataFim={dataCometencia}
                            busca={buscaKpi}
                            reloadToken={reloadTokenKpi}
                            onSelecionarKpi={setKpiSelecionadoId}
                        />
                    ): tabSelect.id === 5 ?(
                        <TimeTelevendasPainel dataFim={dataCometencia} competencia={competencia} />
                    ):(<></>)
                }

                <RodapeMetas
                    cenarios={scenarios}
                    // cenário escolhido em "Copiar cenário"; sem ele, o período da competência do topo
                    periodoSugeridoId={cenarioSelecionado?.idPeridoCompetencia ?? idPeriodoDaCompetencia}
                    cenarioSugeridoId={cenarioSelecionado?.id ?? cenarioDaCompetencia}
                    onMetasImportadas={refetch}
                />
            </div>
            </div>
        </div>
        <ModalDetalheKpi
        // modalKpiAberto, kpiSelecionadoId
            aberto={modalKpiAberto}
            idComissaoVendasKpi={kpiSelecionadoId}
            secaoInicial={secaoModalKpi}
            onFechar={() => setModalKpiAberto(false)}
        />
        </>
    )
}
