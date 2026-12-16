import { CampaignCompetencePeriod } from "src/interfaces/CampaignResume";
import { api, apiParams } from "./api";
import dayjs from "dayjs";
import { CampaignSummary } from "../interfaces/CampaignSummary";
import { CampaignResult } from "../interfaces/CampaignResultTelesales";
import { CampaignSalesRow } from "../interfaces/CampaignSalesRow";
import { CampaignScenarioOptions } from "../interfaces/CampaignScenario";
import { ClientCampaignType, LineProductCampaignType, ManufacturesCampaignType, ProductCampaignType,PaginationType } from "../interfaces/TParamsCampaign";


export type ParamsProp = {
    idCampaign:number,
    pagination?:PaginationType,
    signal?:AbortSignal,
    idItem?:number

}
export async function getCamapignTelesalerPerPeriod(date: Date| string, signal?: AbortSignal): Promise<CampaignCompetencePeriod[]>{
    const formattedDate = dayjs(date).format('YYYY-MM-DD');
    const response = await api.get<CampaignCompetencePeriod[]>(
        `campaign/period`,
         {params: {date: formattedDate }, signal}
        );
    return response.data
}
export async function getCampaignSummaryPerPeriod(date:Date |string, signal?: AbortSignal):Promise<CampaignSummary[]>{
    const formateedDate = dayjs(date).format('YYYY-MM-DD');
    const response = await api.get<CampaignSummary[]>(
        'campaign-summary',
        {params:{competenceDateFrom:formateedDate}, signal}
    )
    console.log(formateedDate);
    return response.data
}
export async function getCampaignSummaryDetailsById(idCampaign:number, signal?: AbortSignal):Promise<CampaignResult[]>{
    const response = await api.get<CampaignResult[]>(
        `campaign-summary/details/${idCampaign}`,
        {   signal   }
    );
    return response.data;

}

export async function getCampaignResumeSellOutDetailsById(idCampaign:number, signal?: AbortSignal, idScenario?: number | null):Promise<CampaignSalesRow[]>{
    const response = await api.get<CampaignSalesRow[]>(
        `campaign-resume-sellout/${idCampaign}`,
        {   params: idScenario != null ? { idScenario } : undefined, signal   }
    );
    return response.data;

}

export async function getCampaignResumeSellOutScenarios(idCampaign:number, signal?: AbortSignal):Promise<CampaignScenarioOptions>{
    const response = await api.get<CampaignScenarioOptions>(
        `campaign-resume-sellout/${idCampaign}/scenarios`,
        {   signal   }
    );
    return response.data;
}
export async function getCampaignParamsManufactures(idCampaign:number, signal?:AbortSignal):Promise<ManufacturesCampaignType[]>{
    const response = await apiParams.get<ManufacturesCampaignType[]>(
        `fabricante/${idCampaign}`,
        {signal}
    );
    return response.data
}
export async function getCampaignParamsLineProducts(idCampaign:number, signal?:AbortSignal):Promise<LineProductCampaignType[]>{
    const response = await apiParams.get<LineProductCampaignType[]>(
        `linha/${idCampaign}`,
        {signal}
    );
    return response.data
}

export async function getCampaignParamsProducts({idCampaign ,pagination, signal, idItem}:ParamsProp):Promise<ProductCampaignType>{
    if(!pagination){        
        const response = await apiParams.get<ProductCampaignType>(
            `produto/${idCampaign}`,
            {params:{
                idProduto:idItem ?? ''
            }, signal}            
        );
        return response.data
    }else{
        const response = await apiParams.get<ProductCampaignType>(
            `produto/${idCampaign}`,
            {params: {
                pageNumber: pagination.pageNumber,
                pageSize:pagination.pageSize
            }, signal}
        );
        return response.data
    }
 
}
export async function getCampaignParamsClient({idCampaign ,pagination, signal, idItem}:ParamsProp):Promise<ClientCampaignType>{
    if(!pagination){

        const response = await apiParams.get<ClientCampaignType>(
            `cliente/${idCampaign}`,            
            {params:{
                idCliente:idItem ?? ''
            },  signal}
        );
        return response.data
    }else{
         const response = await apiParams.get<ClientCampaignType>(
            `cliente/${idCampaign}`,
            {params: {
                pageNumber: pagination.pageNumber,
                pageSize:pagination.pageSize
            }, signal}
        );
        return response.data
    }
}
/** Vincula uma linha de produto à campanha. contem: 'S' inclui, 'N' exclui. Devolve a lista atualizada. */
export async function addCampaignParamsLineProduct(idCampaign:number, idProductLine:number, contem: 'S' | 'N' = 'S'):Promise<LineProductCampaignType[]>{
    const response = await apiParams.post<LineProductCampaignType[]>(
        `linha/${idCampaign}`,
        { idProductLine, contem }
    );
    return response.data
}

/** Remove o vínculo da linha de produto com a campanha. Devolve a lista atualizada. */
export async function removeCampaignParamsLineProduct(idCampaign:number, idProductLine:number):Promise<LineProductCampaignType[]>{
    const response = await apiParams.delete<LineProductCampaignType[]>(
        `linha/${idCampaign}/${idProductLine}`
    );
    return response.data
}

/** Grava de uma vez as linhas incluídas e removidas na tela. Devolve a lista atualizada. */
export async function saveCampaignParamsLineProducts(
    idCampaign:number,
    adicionar:{ idProductLine:number, contem:'S' | 'N' }[],
    remover:number[]
):Promise<LineProductCampaignType[]>{
    const response = await apiParams.put<LineProductCampaignType[]>(
        `linha/${idCampaign}`,
        { adicionar, remover }
    );
    return response.data
}

/** Recalcula a campanha de televendas (executa uspUsuCalculaCampanhaTelevendas). */
export async function calculateCampaignTelesales(idCampaign:number):Promise<void>{
    await api.post(`campanha-televendas/${idCampaign}/calcular`);
}
