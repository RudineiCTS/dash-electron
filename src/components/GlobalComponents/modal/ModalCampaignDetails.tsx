import { useState } from "react";
import { FiAlertTriangle, FiX } from "react-icons/fi";
import { Identification } from "../IdentificacionComponent/Identificacion";
import { PublicTarget } from "../PublicTargetComponent/PublicTarget";
import { TargetControl } from "../TargetControlComponent/TargetControl";
import { ItensProps, ListCardItem } from "../ListCardItemComponent/ListCardItem";
import { ItemManyProp, ListManyItens } from "../ListManyItensComponente/ListManyItens";
import { CampaignSummary } from "../../../interfaces/CampaignSummary";
import dayjs from "dayjs";
import { useParamsCampaign } from "../../../hook/useParamsCampaign";
import { useCampaignConditioning } from "../../../hook/useCampaignConditioning";
import { exportProductsToCsv } from "../../../utils/csvExport";
import Input from "../InputComponent";
import StatusBar from "../StatusBarComponent";
import { getCampaignScript } from "../../../services/campaignScript";
import { calculateCampaignTelesales } from "../../../services/campaign.teleseler";
import { ScriptChoiceModal } from "./ScriptChoiceModal";
import { AddProductLineModal } from "./AddProductLineModal";


type CampaignConfigTab =
  | "informacoes"
  | "escopo"
  | "calculo"
  | "faixas"
  | "regras";

interface CampaignConfigTabDef {
  key: CampaignConfigTab;
  label: string;
  count?: number;
}

const TABS: CampaignConfigTabDef[] = [
  { key: "informacoes", label: "Informações gerais" },
  { key: "escopo", label: "Escopo", count: 2363 },
  { key: "calculo", label: "Cálculo e apuração" },
  { key: "faixas", label: "Faixas de premiação", count: 5 },
  { key: "regras", label: "Regras e validações", count: 2 },
];


interface CampaignConfigData {
  idCampaign: number;
  status: "ATIVA" | "INATIVA" | "ENCERRADA";
  nome: string;  
  tipo: string;  
  inicioVigencia: string; // dd/mm/yyyy
  fimVigencia: string; // dd/mm/yyyy
  dataCompetencia: string; // dd/mm/yyyy    
}

interface CampaignConfigModalProps {
  data: CampaignSummary;
  onSaveAndReprocess?: (data: CampaignSummary) => void;
  onCloseModal:()=>void

}


/** Só campanhas com IDCampanhaTelevendasPeriodoCompetenciaSituacao = 1 podem ser reapuradas. */
const SITUACAO_CALCULAVEL = 1;

const statusStyles: Record<CampaignConfigData["status"], string> = {
  ATIVA: "bg-emerald-100 text-emerald-700",
  INATIVA: "bg-other-badge text-other-muted",
  ENCERRADA: "bg-red-100 text-red-600",
};



export function CampaignConfigModal({
  data,  
  onSaveAndReprocess,
  onCloseModal
}: CampaignConfigModalProps) {
  const [activeTab, setActiveTab] = useState<CampaignConfigTab>("informacoes");
  const [form, setForm] = useState<CampaignSummary>(data);
  const [scriptLoading, setScriptLoading] = useState(false);
  const [scriptMessage, setScriptMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [scriptOptions, setScriptOptions] = useState<{ simpleScript: string; completeScript: string } | null>(null);
  const [addLineOpen, setAddLineOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reprocessing, setReprocessing] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const {
    clientList,
    client,
    manufactures,
    lineProducts,
    lineProductsView,
    addLineProduct,
    removeLineProduct,
    saveLineProducts,
    hasPendingLineChanges,
    products,
    goToClientsPage,
    setClientsPageSize,
    goToProductsPage,
    setProductsPageSize,
    productsList,
    paginationClients,
    paginationProducts,
    loading
  } = useParamsCampaign(form.idCampaign);

  const {
    conditioning,
    loading: conditioningLoading,
    error: conditioningError,
  } = useCampaignConditioning(form.idCampaign);
  const conditioningItem = conditioning[0];
  const situacaoBloqueiaCalculo = form.idCompetencePeriodStatus !== SITUACAO_CALCULAVEL;
  const conditioningTargetPercent = conditioningItem?.validationResult ?? 0;
  const conditioningAchievedPercent = conditioningItem?.percentageAchieved ?? 0;
  const conditioningBlocked = conditioningAchievedPercent < conditioningTargetPercent;

  function VerifyStatusCampaign(earlyEndDate: string | null, endDate: string): "ATIVA" | "ENCERRADA" | "INATIVA" {
    const hoje = dayjs();

    if (earlyEndDate && !dayjs(earlyEndDate).isAfter(hoje, 'day')) {
      return "ENCERRADA";
    }

    if (!dayjs(endDate).isAfter(hoje, 'day')) {
      return "ENCERRADA";
    }

    return "ATIVA";
  }  
  function ShowValuesInLineString<T>(value: T[], field:keyof T, separator = ', '):string {
    return value.map((i)=> String(i[field])).join(separator)
  }
  //MAPEIA LISTA DE ITENS
  function mapManufacturesToItens():ItensProps[] {
    const mapManufactures:ItensProps[] = manufactures.map((m)=> {
        return {
          id: m.idCampaign,
          idItem: m.idManufacturer,
          nomeItem: m.name,
          isValido: m.isValid          
        }
    })
    return mapManufactures;
  }
  function mapLineProductsToItens():ItensProps[] {
    const mapLineProducts:ItensProps[] = lineProductsView.map((m)=> {
        return {
          id: m.idCampaign,
          idItem: m.idProductLine,
          nomeItem: m.name,
          isValido: m.isValid,
          pendente: m.pending
        }
    })
    return mapLineProducts;
  }
  //MAPEIA LISTA DE MUITOS ITENS
  function mapManyProductsToIten():ItemManyProp[]{
    return productsList.map((e)=>({
      id: e.idProduct,
      ativo: e.isValid,
      descricao:e.name      
    }))
  }
  
  function mapManyClientsToIten():ItemManyProp[]{
    return clientList.map((e)=>({
      id: e.idClients,
      ativo: e.isValid,
      descricao:e.clientName,
      cidadeUF: `${e.city}/ ${e.state}`      
    }))
  }

    function handleExportCsv() {
      exportProductsToCsv(
        productsList,
        `campanha-${ form.idCampaign + " - Produtos"}.csv`
      );
    }

    async function handleGerarScript() {
      if (scriptLoading) return;
      setScriptLoading(true);
      setScriptMessage(null);
      try {
        const result = await getCampaignScript(form.idCampaign);
        if (!result.available || !result.simpleScript || !result.completeScript) {
          setScriptMessage({ text: result.reason ?? "Script não disponível para esta campanha.", type: "error" });
          setTimeout(() => setScriptMessage(null), 4000);
          return;
        }
        setScriptOptions({ simpleScript: result.simpleScript, completeScript: result.completeScript });
      } catch {
        setScriptMessage({ text: "Erro ao gerar o script da campanha.", type: "error" });
        setTimeout(() => setScriptMessage(null), 4000);
      } finally {
        setScriptLoading(false);
      }
    }

    function showActionMessage(text: string, type: "success" | "error") {
      setActionMessage({ text, type });
      setTimeout(() => setActionMessage(null), 5000);
    }

    function apiErrorMessage(err: unknown, fallback: string) {
      return (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;
    }

    async function handleSave() {
      if (saving || !hasPendingLineChanges) return;
      setSaving(true);
      setActionMessage(null);
      try {
        await saveLineProducts();
        showActionMessage("Alterações salvas.", "success");
      } catch (err) {
        showActionMessage(apiErrorMessage(err, "Erro ao salvar as alterações da campanha."), "error");
      } finally {
        setSaving(false);
      }
    }

    async function handleReprocess() {
      if (situacaoBloqueiaCalculo) {
        showActionMessage(
          `A campanha ${form.idCampaign} está na situação ${form.idCompetencePeriodStatus} e não pode ser reapurada (só situação ${SITUACAO_CALCULAVEL}).`,
          "error"
        );
        return;
      }
      if (reprocessing || hasPendingLineChanges || form.isDynamic === true) return;
      if (!window.confirm(`Reapurar a campanha ${form.idCampaign}? O resultado atual será recalculado.`)) return;
      setReprocessing(true);
      setActionMessage(null);
      try {
        await calculateCampaignTelesales(form.idCampaign);
        showActionMessage("Campanha reapurada com sucesso.", "success");
        onSaveAndReprocess?.(form);
      } catch (err) {
        showActionMessage(apiErrorMessage(err, "Erro ao reapurar a campanha."), "error");
      } finally {
        setReprocessing(false);
      }
    }

    function handleClose() {
      if (hasPendingLineChanges && !window.confirm("Há alterações não salvas. Fechar e descartar?")) return;
      onCloseModal();
    }

    async function handleChooseScript(type: "simple" | "complete") {
      if (!scriptOptions) return;
      const script = type === "simple" ? scriptOptions.simpleScript : scriptOptions.completeScript;
      setScriptOptions(null);
      try {
        await navigator.clipboard.writeText(script);
        setScriptMessage({ text: "Script copiado para a área de transferência!", type: "success" });
      } catch {
        setScriptMessage({ text: "Erro ao copiar o script.", type: "error" });
      } finally {
        setTimeout(() => setScriptMessage(null), 4000);
      }
    }



  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div className="flex w-full max-w-5xl max-h-[92vh] flex-col overflow-hidden rounded-xl bg-other-card shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between border-b border-other-border px-6 pt-5 pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[var(--accent-strong)] text-xs font-bold text-[var(--accent-strong-text)]">
              {form.idCampaign}
            </span>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-other-text">
                  Configuração da campanha
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-wide ${statusStyles[VerifyStatusCampaign(form.earlyEndDate,form.endDate)]}`}
                >
                  {VerifyStatusCampaign(form.earlyEndDate,form.endDate)}
                </span>
              </div>
              <p className="text-sm text-other-muted uppercase">
                TIPO · {form.campaignTypeDescription} · vigência {dayjs(form.startDate).format('DD/MM/YYYY')} a{" "}
                {dayjs(form.endDate).format('DD/MM/YYYY')} · competência {dayjs(form.competenceDate).format('DD/MM/YYYY')}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            <button
              className="text-sm px-2 bg-other-secondaryBlue text-white rounded-md py-1 cursor-pointer
                         disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={handleGerarScript}
              disabled={scriptLoading || form.isDynamic === true}
              title={form.isDynamic === true ? "Campanhas dinâmicas não geram script" : undefined}
            >
              {scriptLoading ? "Gerando..." : "Gerar script"}
            </button>
            {scriptMessage && (
              <span className={`text-xs ${scriptMessage.type === "success" ? "text-emerald-600" : "text-red-500"}`}>
                {scriptMessage.text}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleClose}
              aria-label="Fechar"
              className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--btn-secondary-border)] text-other-muted transition-colors hover:bg-[var(--btn-secondary-hover-bg)] cursor-pointer"
            >
              <FiX size={16} />
            </button>
          </div>          
        </div>

        {/* Tabs */}
        <div className="flex shrink-0 gap-6 border-b border-other-border px-6">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? "border-[var(--gh-btn-green)] text-[var(--gh-btn-green)]"
                    : "border-transparent text-other-muted hover:text-other-text"
                }`}
              >
                {tab.label}
                {/* {tab.count !== undefined && (
                  <span className="rounded-md bg-other-badge px-1.5 py-0.5 text-[11px] font-semibold text-other-muted">
                    {tab.count.toLocaleString("pt-BR")}
                  </span>
                )} */}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 bg-other-bgAlternative">
          {activeTab === "informacoes" ? (
            <div className="flex flex-col gap-6 bg-other-bgAlternative">
              {/* Identificação */}
                <Identification
                    nome={form.campaignDescription}
                    dataCompetencia={form.competenceDate}
                    dataInicio={form.startDate}
                    dataFim={form.endDate}
                    fornecedor={ShowValuesInLineString(manufactures,'name')}
                    tipo={form.campaignTypeDescription}
                />

              {/* Público e abrangência / Objetivo e controle */}
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <PublicTarget 
                    premiados={['televendas']}
                />
                <TargetControl
                    objetivo={form.goalValue}
                    periodicidadeApuracao="Mensal"
                    prioridade={1}
                    tetoPremiacao={form.totalPot}
                />

              </div>
            </div>
          ) : activeTab === "escopo" ? (
            <div className="flex flex-col gap-6 ">
              <div className="flex gap-4 justify-between">
                  <ListCardItem
                    NomeItens="Fabricantes"
                    itens={mapManufacturesToItens()}
                    />
                  <ListCardItem
                    NomeItens="Linha Produto"
                    itens={mapLineProductsToItens()}
                    isEditable
                    onAdicionar={() => setAddLineOpen(true)}
                    onRemover={removeLineProduct}
                  />
                </div>
                {/* lista de produtos */}
                <ListManyItens
                  headerTable={['ID','DESCRIÇÃO','CODBARRAS', 'FABRICANTES', 'AÇÃO']}
                  itens={mapManyProductsToIten()}
                  nomeList="Produtos"
                  onBuscar={()=>console.log('teste')}              
                  totalAtivos={paginationProducts.totalCount}
                  totalItens={paginationProducts.totalCount}  
                  pagination={paginationProducts}  
                  onChangePage={goToProductsPage}   
                  onExportarLista={handleExportCsv}    
                />
                {/* lista de clientes */}
                <ListManyItens
                  headerTable={['ID','NOME','CIDADE/UF', 'AÇÃO']}
                  itens={mapManyClientsToIten()}
                  nomeList="Clientes"
                  onBuscar={()=>console.log('teste')}              
                  totalAtivos={paginationClients.totalCount}
                  totalItens={paginationClients.totalCount}            
                  pagination={paginationClients} 
                  onChangePage={goToClientsPage}   
                  footerClientes="Grandes Contas não considerado"       
                />
            </div>


          ) :  activeTab === "calculo" ? (
            <div className="flex ">
              <div className="flex flex-col bg-other-card p-4 rounded-lg w-full gap-6">
                {conditioningLoading ? (
                  <p className="text-sm text-other-muted py-6 text-center">Carregando campanha condicionante...</p>
                ) : conditioningError ? (
                  <p className="text-sm text-red-500 py-6 text-center">{conditioningError}</p>
                ) : !conditioningItem ? (
                  <p className="text-sm text-other-muted py-6 text-center">
                    Esta campanha não possui campanha condicionante configurada.
                  </p>
                ) : (
                  <>
                    <div className="flex">
                      <Input
                        onChangeValue={()=>{}}
                        value={`#${conditioningItem.idConditioningCampaign} - ${conditioningItem.conditioningCampaignDescription ?? ""}`}
                        label="CAMPANHA CONDICIONANTE"
                      />
                      <Input onChangeValue={()=>{}} value="Atingimento >=" label="CONDIÇÃO"/>
                      <Input
                        onChangeValue={()=>{}}
                        value={conditioningItem.validationResult != null ? `${conditioningItem.validationResult}%` : "-"}
                        label="%MINIMO"
                      />
                    </div>
                    {/* STATUS BAR */}
                    <div className="grid grid-cols-2 gap-6">
                      <StatusBar
                        colorValue="ff"
                        conditionCampaign={`#${conditioningItem.idConditioningCampaign}`}
                        labelValue="SITUAÇÃO DA CONDICIONANTE HOJE"
                        valuePercent={conditioningAchievedPercent}
                        valueTargetPercent={conditioningTargetPercent}
                        />

                      {conditioningBlocked ? (
                        <div className="bg-red-100 p-4 rounded-e-md border-l-4 border-red-500">
                          <h1 className="text-xs font-semibold tracking-wide">EFEITO NA APURAÇÃO ATUAL</h1>
                          <p className='text-xs mt-3 tracking-wide'>
                            Premiação bloqueada - Campanha condicionante esta abaixo do valor da condição.
                            O valor Apurado continua sendo calculado e exibido, mas não gera pagamento
                          </p>
                        </div>
                      ) : (
                        <div className="bg-emerald-50 p-4 rounded-e-md border-l-4 border-emerald-500">
                          <h1 className="text-xs font-semibold tracking-wide">EFEITO NA APURAÇÃO ATUAL</h1>
                          <p className='text-xs mt-3 tracking-wide'>
                            Premiação liberada - Campanha condicionante atingiu o valor da condição.
                          </p>
                        </div>
                      )}
                    </div>
                  </>
                )}
                <div>
                  <h1 className='text-xs font-semibold tracking-wide text-slate-500'>Tipo Apuração</h1>
                </div>
              </div>
            </div>

          ) : activeTab ==="faixas" ? (
            <div className="flex">
              <div className='border-other-orange border-solid border-2 rounded-t-md  rounded-b-sm bg-other-card flex flex-col items-center w-28'>
                <h1 className="border-b-2 border-other-secondaryBlue w-full text-center mb-3">Premios</h1>
                <ul className='w-full flex justify-center flex-col '>
                  <li className="border-b-2 w-full text-center">1° 500</li>
                  <li  className="border-b-2 w-full text-center">1° 500</li>
                  <li  className="border-b-2 w-full text-center">1° 500</li>
                  <li  className="border-b-2 w-full text-center">1° 500</li>
                </ul>
              </div>
            </div>
          ): (
            <div className="flex h-full items-center justify-center py-16 text-sm text-other-muted">
              Conteúdo da aba "{TABS.find((t) => t.key === activeTab)?.label}"
              ainda não implementado.
            </div>
          )}
        </div>

        {situacaoBloqueiaCalculo && (
          <div className="flex shrink-0 items-center gap-2 border-t border-l-4 border-other-border border-l-amber-500 bg-amber-50 px-6 py-2 text-xs text-amber-800">
            <FiAlertTriangle className="shrink-0 text-amber-600" />
            Esta campanha está na situação {form.idCompetencePeriodStatus} e não pode ser reapurada. Só campanhas na situação {SITUACAO_CALCULAVEL} são calculadas.
          </div>
        )}

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between border-t border-other-border px-6 py-4">          
          <div className="flex items-center gap-3">
            <button
              onClick={handleSave}
              disabled={saving || !hasPendingLineChanges}
              title={!hasPendingLineChanges ? "Nenhuma alteração para salvar" : undefined}
              className="rounded-md bg-[var(--gh-btn-green)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--gh-btn-green-hover)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? "Salvando..." : "Salvar"}
            </button>
            <button
              onClick={handleReprocess}
              disabled={reprocessing || hasPendingLineChanges || form.isDynamic === true}
              title={
                situacaoBloqueiaCalculo
                  ? `Campanha na situação ${form.idCompetencePeriodStatus}: só a situação ${SITUACAO_CALCULAVEL} pode ser reapurada`
                  : form.isDynamic === true
                  ? "Campanhas dinâmicas não são reapuradas pela procedure"
                  : hasPendingLineChanges
                    ? "Salve as alterações antes de reapurar"
                    : undefined
              }
              className="rounded-md border border-[var(--gh-btn-green)] px-4 py-2 text-sm font-semibold text-[var(--gh-btn-green)] transition-colors hover:bg-[var(--btn-secondary-hover-bg)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {reprocessing ? "Reapurando..." : "Reapurar"}
            </button>
            {hasPendingLineChanges && !actionMessage && (
              <span className="text-xs text-other-muted">Há alterações não salvas.</span>
            )}
            {actionMessage && (
              <span className={`text-xs ${actionMessage.type === "success" ? "text-emerald-600" : "text-red-500"}`}>
                {actionMessage.text}
              </span>
            )}
          </div>
        </div>
      </div>

      {addLineOpen && (
        <AddProductLineModal
          linkedIds={lineProductsView.map((l) => l.idProductLine)}
          onAdd={addLineProduct}
          onClose={() => setAddLineOpen(false)}
        />
      )}

      {scriptOptions && (
        <ScriptChoiceModal
          onChoose={handleChooseScript}
          onClose={() => setScriptOptions(null)}
        />
      )}
    </div>
  );
}