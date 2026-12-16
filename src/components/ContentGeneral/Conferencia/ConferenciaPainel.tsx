import { useState } from "react";
import { ArrowLeft, ChevronRight, ClipboardCheck, LucideIcon, Wallet } from "lucide-react";
import { useConferenciaComissao } from "../../../hook/useConferenciaComissao";
import { ConferenciaBase } from "./ConferenciaBase";
import { ConferenciaPagamento } from "./ConferenciaPagamento";

type SecaoConferencia = "base" | "pagamento";

interface CardMenu {
    id: SecaoConferencia;
    titulo: string;
    descricao: string;
    icone: LucideIcon;
}

const CARDS: CardMenu[] = [
    {
        id: "base",
        titulo: "Base",
        descricao: "Confira a premiação de cada pessoa por KPI e corrija o valor do prêmio.",
        icone: ClipboardCheck,
    },
    {
        id: "pagamento",
        titulo: "Pagamento",
        descricao: "Prêmio por pessoa e KPI, pronto para exportar e enviar para pagamento.",
        icone: Wallet,
    },
];

interface ConferenciaPainelProps {
    /** IDComissaoVendasPeriodoCompetencia da competência do topo. */
    periodoId: number | null;
    competencia: string;
}

/** Aba "Conferência": menu em cards que leva para Base e Pagamento (mesma base de dados para as duas). */
export function ConferenciaPainel({ periodoId, competencia }: ConferenciaPainelProps) {
    const [secao, setSecao] = useState<SecaoConferencia | null>(null);
    const base = useConferenciaComissao(periodoId);

    if (secao) {
        const card = CARDS.find((c) => c.id === secao)!;
        return (
            <div className="flex flex-col gap-3 min-w-0 pb-4">
                <button
                    type="button"
                    onClick={() => setSecao(null)}
                    className="self-start flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-general-textMuted hover:bg-general-badgeBg cursor-pointer"
                >
                    <ArrowLeft size={16} />
                    Conferência
                    <span className="text-general-textMuted">/</span>
                    <span className="font-bold text-general-textStrong">{card.titulo}</span>
                </button>
                {secao === "base" ? (
                    <ConferenciaBase
                        resultado={base.resultado}
                        carregando={base.carregando}
                        erro={base.erro}
                        onRecarregar={base.recarregar}
                        onAlterarCampo={base.alterarCampo}
                    />
                ) : (
                    <ConferenciaPagamento
                        resultado={base.resultado}
                        carregando={base.carregando}
                        erro={base.erro}
                        competencia={competencia}
                    />
                )}
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 py-2">
            {CARDS.map((card) => {
                const Icone = card.icone;
                return (
                    <button
                        key={card.id}
                        type="button"
                        onClick={() => setSecao(card.id)}
                        className="group flex items-start gap-4 rounded-xl border border-general-border bg-white p-5 text-left shadow-sm transition hover:border-general-orange hover:shadow-md cursor-pointer"
                    >
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-general-badgeBg text-general-indigo group-hover:bg-general-orange group-hover:text-white transition-colors">
                            <Icone size={22} />
                        </span>
                        <span className="flex flex-1 flex-col gap-1">
                            <span className="text-base font-bold text-general-textStrong">{card.titulo}</span>
                            <span className="text-sm text-general-textMuted">{card.descricao}</span>
                        </span>
                        <ChevronRight size={18} className="mt-1 text-general-textMuted group-hover:text-general-orange" />
                    </button>
                );
            })}
        </div>
    );
}
