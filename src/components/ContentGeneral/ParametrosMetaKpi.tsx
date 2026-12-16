import { useState } from "react";
import { TableComponent, TableRow } from "./SharedGeneral/TableComponent";
import { useComissaoVendasKpi } from "../../hook/useComissaoVendasKpi";
import { ComissaoVendasKpi } from "../../interfaces/ComissaoVendasKpi";

const listHeaders = [
    { id: 0, name: "ID KPI" },
    { id: 1, name: "Código" },
    { id: 2, name: "Descrição KPI" },
    { id: 3, name: "Natureza" },
    { id: 4, name: "Prioridade" },
    { id: 5, name: "Tipo Pessoa" },
    { id: 6, name: "ID Fórmula Cálculo" },
    { id: 7, name: "Fórmula de Cálculo" },
    { id: 8, name: "Tipo Meta" },
    { id: 9, name: "ID Faixa Premiação" },
    { id: 10, name: "Faixa Premiação" },
    { id: 11, name: "Nome KPI" },
];

interface ParametrosMetaKpiProps {
    dataFim: string | null;
    busca?: string;
    reloadToken?: number;
    onSelecionarKpi?: (kpi: ComissaoVendasKpi) => void;
}

export function ParametrosMetaKpi({ dataFim, busca = "", reloadToken, onSelecionarKpi }: ParametrosMetaKpiProps) {
    const { kpis, loading, error } = useComissaoVendasKpi(dataFim, reloadToken);
    const [kpiSelecionadoId, setKpiSelecionadoId] = useState<number | null>(null);

    const termo = busca.trim().toLowerCase();
    const kpisFiltrados = termo
        ? kpis.filter(
              (kpi) =>
                  kpi.codigoKpi?.toLowerCase().includes(termo) ||
                  kpi.descricaoKpi?.toLowerCase().includes(termo) ||
                  kpi.nomeKpi?.toLowerCase().includes(termo)
          )
        : kpis;

    const linhas: TableRow[] = kpisFiltrados.map((kpi) => ({
        key: kpi.idComissaoVendasKpi,
        cells: [
            kpi.idComissaoVendasKpi ?? "-",
            kpi.codigoKpi ?? "-",
            kpi.descricaoKpi ?? "-",
            kpi.natureza ?? "-",
            kpi.prioridade ?? "-",
            kpi.tipoPessoa ?? "-",
            kpi.idComissaoVendasFormulaCalculo ?? "-",
            kpi.descricaoFormulaCalculo ?? "-",
            kpi.descricaoMetaTipo ?? "-",
            kpi.idComissaoVendasTipoFaixaPremiacao ?? "-",
            kpi.descricaoTipoFaixaPremiacao ?? "-",
            kpi.nomeKpi ?? "-",
        ],
    }));

    function handleClickLinha(key: string | number) {
        const id = Number(key);
        setKpiSelecionadoId(id);
        const kpi = kpis.find((k) => k.idComissaoVendasKpi === id);
        if (kpi) onSelecionarKpi?.(kpi);
    }

    return (
        <TableComponent
            listHeaders={listHeaders}
            rows={linhas}
            loading={loading}
            erro={error || null}
            linhaExpandidaKey={kpiSelecionadoId}
            onClickLinha={handleClickLinha}
            mensagemVazio={
                dataFim == null
                    ? "Selecione uma competência para ver os KPIs."
                    : termo
                    ? "Nenhum KPI encontrado para essa busca."
                    : "Nenhum KPI encontrado para essa competência."
            }
        />
    );
}
