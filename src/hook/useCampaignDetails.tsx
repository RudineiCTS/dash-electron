import { useCallback, useEffect, useState } from "react";
import { getCampaignResumeSellOutDetailsById, getCampaignResumeSellOutScenarios, getCampaignSummaryDetailsById } from "../services/campaign.teleseler";
import { CampaignResult } from "../interfaces/CampaignResultTelesales";
import { CampaignSalesRow } from "../interfaces/CampaignSalesRow";
import { CampaignScenarioOptions } from "../interfaces/CampaignScenario";

export function useCampaignDetails(idCampaign:number, isDynamic?:boolean){    
    const [campaignsDetails, setCampaignsDetails] = useState<CampaignResult[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const [campaignResumeSellOut, setCampaignResumeSellOut] = useState<CampaignSalesRow[]>([]);
    const [loadingSellOut, setLoadingSellOut] = useState(false);
    const [errorSellOut, setErrorSellOut] = useState("");

    // Cenário de comissão: null = principal do mês de apuração (a API decide).
    // A seleção guarda a campanha a que pertence, então trocar de campanha volta ao principal.
    const [scenarioOptions, setScenarioOptions] = useState<CampaignScenarioOptions | null>(null);
    const [scenarioSelection, setScenarioSelection] = useState<{ idCampaign: number; idScenario: number | null }>({
      idCampaign,
      idScenario: null,
    });
    const selectedScenario = scenarioSelection.idCampaign === idCampaign ? scenarioSelection.idScenario : null;

    const selectScenario = useCallback((idScenario: number | null) => {
      setScenarioSelection({ idCampaign, idScenario });
    }, [idCampaign]);

    const fetchCampaignDetails = useCallback(async (signal?: AbortSignal) => {
      try {
        setLoading(true);
        setError("");
        const data = await getCampaignSummaryDetailsById(idCampaign!, signal);

        setCampaignsDetails(data);
      } catch (err) {
        // Não trata erro de abort como erro real
        if (err instanceof Error && err.name === 'AbortError') return;

        setError(`Erro ao buscar Campanhas pelo período ${idCampaign}`);
      } finally {
        setLoading(false);
      }
    }, [idCampaign]);

    const fetchCampaignResumeSellOut = useCallback(async(signal?:AbortSignal) => {
      try {
        if(isDynamic === true){
          return 
        }
        setLoadingSellOut(true);
        setErrorSellOut("")
        const data = await getCampaignResumeSellOutDetailsById(idCampaign!, signal, selectedScenario);

        setCampaignResumeSellOut(data);
         } catch (err) {
        // Não trata erro de abort como erro real
        if (err instanceof Error && (err.name === 'AbortError' || err.name === 'CanceledError')) return;

        setErrorSellOut(`Erro ao buscar Campanhas pelo período ${idCampaign}`);
      } finally {
        setLoadingSellOut(false);
      }
      },[idCampaign, isDynamic, selectedScenario])

    useEffect(() => {
      if (isDynamic === true) return;
      const controller = new AbortController();
      setScenarioOptions(null);
      getCampaignResumeSellOutScenarios(idCampaign, controller.signal)
        .then(setScenarioOptions)
        .catch(() => { /* sem lista de cenários o filtro simplesmente não aparece; a consulta usa o principal */ });
      return () => controller.abort();
    }, [idCampaign, isDynamic]);

    
    useEffect(() => {
      const controller = new AbortController();
      fetchCampaignDetails(controller.signal);
      return () => controller.abort(); // cancela se o efeito rodar de novo ou desmontar
    }, [fetchCampaignDetails]); // 👈 agora reage à mudança de data

    useEffect(() => {
      const controller = new AbortController();
      fetchCampaignResumeSellOut(controller.signal);
      return () => controller.abort(); // cancela se o efeito rodar de novo ou desmontar
    }, [fetchCampaignResumeSellOut]); // 👈 agora reage à mudança de data
 return {
    campaignsDetails,
    loading,
    error,
    fetchCampaignDetails,

    campaignResumeSellOut,
    loadingSellOut,
    errorSellOut,
    fetchCampaignResumeSellOut,

    scenarioOptions,
    selectedScenario,
    selectScenario
  }
}