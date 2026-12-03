import {
    IndustryLookupItem,
    IndustryLookups,
    IndustryReportFilter,
    IndustryReportResponse,
} from "../interfaces/IndustryReport";
import { api } from "./api";

export async function getIndustryReport(
    filter: IndustryReportFilter,
    signal?: AbortSignal
): Promise<IndustryReportResponse> {
    // consultas pesadas (base consolidada inteira) — timeout maior que o padrão
    const response = await api.post<IndustryReportResponse>("industry-report", filter, {
        signal,
        timeout: 180_000,
    });
    return response.data;
}

export async function getIndustryLookups(signal?: AbortSignal): Promise<IndustryLookups> {
    const response = await api.get<IndustryLookups>("industry-report/lookups", { signal });
    return response.data;
}

export async function searchIndustryProducts(
    search: string,
    manufacturers: number[],
    signal?: AbortSignal
): Promise<IndustryLookupItem[]> {
    const params = new URLSearchParams();
    params.set("search", search);
    manufacturers.forEach((id) => params.append("idManufacturer", String(id)));
    const response = await api.get<IndustryLookupItem[]>(`industry-report/products?${params.toString()}`, { signal });
    return response.data;
}
