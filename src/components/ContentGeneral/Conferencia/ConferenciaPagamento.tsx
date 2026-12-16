import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { CalculoComissaoResultado } from "../../../interfaces/CalculoComissao";
import { exportarExcel } from "../../../utils/exportarExcel";
import { Indicador, moeda } from "./ConferenciaBase";

export interface LinhaPagamento {
    idPessoa: number;
    nome: string;
    descricaoKpi: string;
    premio: number;
}

/** Mesma regra da aba "Pagamento" da planilha: soma do prêmio por pessoa e KPI, ordenado por pessoa e KPI. */
export function montarPagamento(resultado: CalculoComissaoResultado | null): LinhaPagamento[] {
    const mapa = new Map<string, LinhaPagamento>();
    for (const l of resultado?.linhas ?? []) {
        const descricaoKpi = (l.descricaoKpi ?? l.codigoKpi ?? "-").trim();
        const chave = `${l.idPessoa}|${descricaoKpi}`;
        const atual = mapa.get(chave);
        if (atual) atual.premio += l.valorPremio;
        else mapa.set(chave, { idPessoa: l.idPessoa, nome: (l.pessoa ?? "").trim(), descricaoKpi, premio: l.valorPremio });
    }
    return Array.from(mapa.values()).sort(
        (a, b) => a.idPessoa - b.idPessoa || a.descricaoKpi.localeCompare(b.descricaoKpi, "pt-BR")
    );
}

interface ConferenciaPagamentoProps {
    resultado: CalculoComissaoResultado | null;
    carregando: boolean;
    erro: string;
    competencia: string;
}

/** Aba "Pagamento" da conferência: o que vai para o e-mail de pagamento, exportado em Excel. */
export function ConferenciaPagamento({ resultado, carregando, erro, competencia }: ConferenciaPagamentoProps) {
    const [busca, setBusca] = useState("");
    const linhas = useMemo(() => montarPagamento(resultado), [resultado]);

    const filtradas = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        if (!termo) return linhas;
        return linhas.filter(
            (l) =>
                String(l.idPessoa).includes(termo) ||
                l.nome.toLowerCase().includes(termo) ||
                l.descricaoKpi.toLowerCase().includes(termo)
        );
    }, [linhas, busca]);

    const total = linhas.reduce((s, l) => s + l.premio, 0);
    const pessoas = new Set(linhas.map((l) => l.idPessoa)).size;

    function exportar() {
        exportarExcel<LinhaPagamento>({
            arquivo: `Pagamento comissão televendas - ${competencia.replace(/\s*\/\s*/g, " ")}`,
            aba: "Pagamento",
            totalizar: true,
            linhas,
            colunas: [
                { titulo: "IDPessoa", largura: 12, tipo: "numero", valor: (l) => l.idPessoa },
                { titulo: "Nome", largura: 45, valor: (l) => l.nome },
                { titulo: "DescricaoKPI", largura: 45, valor: (l) => l.descricaoKpi },
                { titulo: "Prêmio", largura: 14, tipo: "moeda", valor: (l) => l.premio },
            ],
        });
    }

    if (carregando) return <p className="py-6 text-center text-sm text-general-textMuted">Carregando o pagamento...</p>;
    if (erro) return <p className="py-6 text-center text-sm text-red-500">{erro}</p>;
    if (!resultado) return <p className="py-6 text-center text-sm text-general-textMuted">Selecione uma competência.</p>;

    return (
        <div className="flex flex-col gap-4 min-w-0">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                <Indicador rotulo="Total a pagar" valor={moeda(total)} destaque />
                <Indicador rotulo="Pessoas" valor={pessoas.toLocaleString("pt-BR")} />
                <Indicador rotulo="Linhas" valor={linhas.length.toLocaleString("pt-BR")} />
            </div>

            <div className="flex flex-wrap items-center gap-3">
                <label className="flex flex-1 min-w-60 items-center gap-2 rounded-lg border border-general-cardBorder bg-white px-3 py-2">
                    <Search size={16} className="text-general-textMuted shrink-0" />
                    <input
                        value={busca}
                        onChange={(e) => setBusca(e.target.value)}
                        placeholder="Pessoa ou KPI..."
                        className="w-full bg-transparent text-sm outline-none"
                    />
                </label>
                <button
                    type="button"
                    onClick={exportar}
                    disabled={linhas.length === 0}
                    className="flex h-10 items-center gap-2 rounded-lg bg-general-orange px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                    <Download size={16} /> Exportar Excel
                </button>
            </div>

            <div className="overflow-x-auto rounded-lg border border-general-cardBorder bg-white">
                <table className="w-full border-collapse text-sm">
                    <thead>
                        <tr className="bg-indigo-950 text-xs font-bold uppercase tracking-wide text-white">
                            <th className="px-3 py-3 text-left">ID pessoa</th>
                            <th className="px-3 py-3 text-left">Nome</th>
                            <th className="px-3 py-3 text-left">Descrição KPI</th>
                            <th className="px-3 py-3 text-right">Prêmio</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filtradas.length === 0 ? (
                            <tr>
                                <td colSpan={4} className="px-4 py-6 text-center text-gray-400">Nenhuma linha encontrada.</td>
                            </tr>
                        ) : (
                            filtradas.map((l) => (
                                <tr key={`${l.idPessoa}|${l.descricaoKpi}`} className="border-b border-gray-100 hover:bg-gray-50">
                                    <td className="px-3 py-2 text-gray-700">{l.idPessoa}</td>
                                    <td className="px-3 py-2 text-gray-700">{l.nome || "-"}</td>
                                    <td className="px-3 py-2 text-gray-700">{l.descricaoKpi}</td>
                                    <td className="px-3 py-2 text-right font-semibold text-general-textStrong">
                                        {l.premio ? moeda(l.premio) : "-"}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
