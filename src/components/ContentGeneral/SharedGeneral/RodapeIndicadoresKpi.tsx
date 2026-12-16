import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";
import { GRUPOS_KPI, KpiItem } from "./KpiSideBarPanel";
import { ComissaoVendasKpi } from "../../../interfaces/ComissaoVendasKpi";

interface RodapeIndicadoresKpiProps {
    /** Ex.: "Campanha SAC · Dezembro / 2026". */
    subtitulo: string;
    /** KPI escolhido na tabela da aba Comissão KPI; sem ele os indicadores ficam travados. */
    kpiSelecionado: ComissaoVendasKpi | null;
    onSelecionarIndicador: (item: KpiItem) => void;
}

function CampoResumo({ label, valor, destaque = false }: { label: string; valor: string; destaque?: boolean }) {
    return (
        <div className="flex flex-col gap-1 min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wide text-general-labelText">{label}</span>
            <span className={`text-sm font-bold truncate ${destaque ? "text-general-orange" : "text-general-textStrong"}`}>
                {valor}
            </span>
        </div>
    );
}

/**
 * Rodapé da aba Comissão KPI. Fechado mostra o KPI selecionado na tabela; clicando nele sobe um painel com os
 * Indicadores de Desempenho, e escolher um indicador abre o detalhe do KPI naquela seção.
 */
export function RodapeIndicadoresKpi({ subtitulo, kpiSelecionado, onSelecionarIndicador }: RodapeIndicadoresKpiProps) {
    const [expandido, setExpandido] = useState(false);
    const [busca, setBusca] = useState("");

    // fecha o painel com Esc
    useEffect(() => {
        if (!expandido) return;
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && setExpandido(false);
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [expandido]);

    const itens = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        if (!termo) return GRUPOS_KPI;
        return GRUPOS_KPI.filter((item) => item.label.toLowerCase().includes(termo));
    }, [busca]);

    const rotuloKpi = kpiSelecionado
        ? `${kpiSelecionado.codigoKpi ?? kpiSelecionado.idComissaoVendasKpi} · ${kpiSelecionado.descricaoKpi ?? "-"}`
        : "Nenhum KPI selecionado";

    return (
        <div className="sticky bottom-0 z-30 mt-auto">
            {expandido && (
                <div className="absolute bottom-full left-0 right-0 max-h-[78vh] overflow-auto rounded-t-xl border border-b-0 border-general-cardBorder bg-white px-6 py-5 shadow-[0_-8px_24px_rgba(0,0,0,0.10)]">
                    <div className="flex flex-col gap-5">
                        <div className="flex items-start justify-between gap-4">
                            <div className="flex flex-col gap-1">
                                <h2 className="text-base font-bold text-general-textStrong">Indicadores de Desempenho</h2>
                                <span className="text-xs text-general-textMuted">{subtitulo}</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setExpandido(false)}
                                className="p-1.5 rounded-lg text-general-textMuted hover:bg-gray-100 cursor-pointer"
                                aria-label="Fechar indicadores"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <label className="flex items-center gap-2 rounded-lg border border-general-cardBorder bg-gray-50 px-3 py-2 sm:max-w-sm">
                            <Search size={16} className="text-general-textMuted shrink-0" />
                            <input
                                type="text"
                                value={busca}
                                onChange={(e) => setBusca(e.target.value)}
                                placeholder="Buscar indicador..."
                                className="w-full bg-transparent text-sm text-general-textStrong outline-none placeholder:text-general-textMuted"
                            />
                        </label>

                        {!kpiSelecionado && (
                            <p className="text-sm text-general-textMuted">
                                Selecione um KPI na tabela para abrir os indicadores dele.
                            </p>
                        )}

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                            {itens.map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    disabled={!kpiSelecionado}
                                    onClick={() => onSelecionarIndicador(item)}
                                    className="rounded-lg border border-general-cardBorder px-4 py-2.5 text-left text-sm font-semibold text-general-textStrong transition-colors hover:border-general-orange hover:bg-general-orange hover:text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-general-textStrong disabled:hover:border-general-cardBorder"
                                >
                                    {item.label}
                                </button>
                            ))}
                            {itens.length === 0 && (
                                <p className="col-span-full text-sm text-general-textMuted">Nenhum indicador encontrado.</p>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <button
                type="button"
                onClick={() => setExpandido((v) => !v)}
                title={expandido ? "Recolher" : "Expandir: indicadores de desempenho"}
                className="flex w-full items-center justify-between gap-4 rounded-t-xl border border-general-cardBorder bg-white px-6 py-4 text-left shadow-[0_-4px_12px_rgba(0,0,0,0.04)] cursor-pointer"
            >
                <div className="flex flex-wrap items-center gap-8 min-w-0">
                    <CampoResumo label="Indicadores de desempenho" valor={subtitulo} />
                    <div className="hidden h-8 w-px bg-general-divider sm:block" />
                    <CampoResumo label="KPI selecionado" valor={rotuloKpi} destaque={!!kpiSelecionado} />
                </div>
                {expandido ? (
                    <ChevronDown size={18} className="text-general-labelText shrink-0" />
                ) : (
                    <ChevronUp size={18} className="text-general-labelText shrink-0" />
                )}
            </button>
        </div>
    );
}
