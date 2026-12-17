import { useState } from "react";
import { ArrowLeft, BarChart3, ChevronRight, Target, UserCheck, LucideIcon } from "lucide-react";
import { ProspeccaoPainel } from "./ProspeccaoPainel";
import { ExclusivasCadastro } from "./ExclusivasCadastro";
// mesma tela do site web, na visão de gestor (todas as indústrias e operadores)
import { ExclusivasPainel } from "../../../web/pages/ExclusivasPage";

type SecaoTimeTelevendas = "prospeccao" | "exclusivas" | "acompanhamento-exclusivas";

interface CardMenu {
    id: SecaoTimeTelevendas;
    titulo: string;
    descricao: string;
    icone: LucideIcon;
}

const CARDS: CardMenu[] = [
    {
        id: "prospeccao",
        titulo: "Prospecção",
        descricao: "Acompanhe a prospecção de clientes do time de televendas.",
        icone: Target,
    },
    {
        id: "exclusivas",
        titulo: "Exclusivas",
        descricao: "Cadastre e altere os exclusivos por linha e fabricante.",
        icone: UserCheck,
    },
    {
        id: "acompanhamento-exclusivas",
        titulo: "Acompanhamento exclusivas",
        descricao: "Positivação por cliente, carteira, oportunidades e pedidos não faturados.",
        icone: BarChart3,
    },
];

interface TimeTelevendasPainelProps {
    dataFim: string | null;
    competencia: string;
}

/** Aba "Time televendas": menu em cards que leva para Prospecção e Exclusivas. */
export function TimeTelevendasPainel({ dataFim, competencia }: TimeTelevendasPainelProps) {
    const [secao, setSecao] = useState<SecaoTimeTelevendas | null>(null);

    if (secao) {
        const card = CARDS.find((c) => c.id === secao)!;
        return (
            <div className="flex flex-col gap-3 min-w-0">
                <button
                    type="button"
                    onClick={() => setSecao(null)}
                    className="self-start flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-general-textMuted hover:bg-general-badgeBg cursor-pointer"
                >
                    <ArrowLeft size={16} />
                    Time televendas
                    <span className="text-general-textMuted">/</span>
                    <span className="font-bold text-general-textStrong">{card.titulo}</span>
                </button>
                {secao === "prospeccao" ? (
                    <ProspeccaoPainel dataFim={dataFim} />
                ) : secao === "exclusivas" ? (
                    <ExclusivasCadastro competencia={competencia} />
                ) : (
                    <div className="text-github-text">
                        <ExclusivasPainel idPessoa={null} ehGestor permitirLancamentoManual />
                    </div>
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
