import { useCallback, useEffect, useState } from "react";
import { IndustryLookups, IndustryReportFilter, IndustryReportResponse } from "../interfaces/IndustryReport";
import { getIndustryLookups, getIndustryReport } from "../services/industryReport";

/** Carrega o relatório sempre que `filter` muda (null = ainda não aplicado). */
export function useIndustryReport(filter: IndustryReportFilter | null) {
    const [report, setReport] = useState<IndustryReportResponse | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const fetchReport = useCallback(async (signal?: AbortSignal) => {
        if (!filter) return;
        try {
            setLoading(true);
            setError("");
            const data = await getIndustryReport(filter, signal);
            setReport(data);
        } catch (err) {
            if (err instanceof Error && (err.name === "AbortError" || err.name === "CanceledError")) return;
            setReport(null);
            setError("Erro ao buscar o relatório de sell-out da indústria");
        } finally {
            if (!signal?.aborted) setLoading(false);
        }
    }, [filter]);

    useEffect(() => {
        const controller = new AbortController();
        fetchReport(controller.signal);
        return () => controller.abort();
    }, [fetchReport]);

    return { report, loading, error, setError };
}

/** Listas dos filtros (fabricante, linha, origem, ...). Carrega uma vez. */
export function useIndustryLookups() {
    const [lookups, setLookups] = useState<IndustryLookups | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();
        getIndustryLookups(controller.signal)
            .then(setLookups)
            .catch((err) => {
                if (err instanceof Error && (err.name === "AbortError" || err.name === "CanceledError")) return;
                setError("Erro ao carregar as opções dos filtros");
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, []);

    return { lookups, loading, error };
}
