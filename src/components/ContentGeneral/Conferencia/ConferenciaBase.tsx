import { KeyboardEvent, useMemo, useState } from "react";
import { Pencil, RotateCcw, Search } from "lucide-react";
import dayjs from "dayjs";
import { CalculoComissaoLinha, CalculoComissaoResultado } from "../../../interfaces/CalculoComissao";
import { chaveLinhaBase } from "../../../hook/useConferenciaComissao";
import { CampoEditavelBase } from "../../../services/conferenciaComissao";

const LINHAS_POR_PAGINA = 200;

export function moeda(valor: number): string {
    return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function numero(valor: number): string {
    return valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Aceita "1.234,56", "1234,56" e "1234.56". */
function lerValor(texto: string): number | null {
    const limpo = texto.trim().replace(/[R$\s]/g, "");
    if (!limpo) return null;
    const normalizado = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
    const v = Number(normalizado);
    return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
}

export function Indicador({ rotulo, valor, destaque = false }: { rotulo: string; valor: string; destaque?: boolean }) {
    return (
        <div className="flex flex-col gap-1 rounded-lg border border-general-cardBorder bg-white px-4 py-3">
            <span className="text-[11px] font-bold uppercase tracking-wide text-general-labelText">{rotulo}</span>
            <strong className={`text-base ${destaque ? "text-general-orange" : "text-general-textStrong"}`}>{valor}</strong>
        </div>
    );
}

type ValorCelula = number | string;

interface CelulaEditavelProps {
    linha: CalculoComissaoLinha;
    campo: CampoEditavelBase;
    /** "moeda" e "numero" pedem número (aceitam 1.234,56); "texto" abre uma caixa de texto (log). */
    tipo: "moeda" | "numero" | "texto";
    onSalvar: (linha: CalculoComissaoLinha, campo: CampoEditavelBase, valor: ValorCelula) => Promise<void>;
}

function exibir(tipo: CelulaEditavelProps["tipo"], valor: ValorCelula | null | undefined): string {
    if (tipo === "texto") return (valor as string | null | undefined)?.trim() || "-";
    const n = Number(valor ?? 0);
    return tipo === "moeda" ? moeda(n) : numero(n);
}

/** Célula editável: clicando vira campo; Enter (Ctrl+Enter no log) grava no banco, Esc cancela. */
function CelulaEditavel({ linha, campo, tipo, onSalvar }: CelulaEditavelProps) {
    const atual = linha[campo] as ValorCelula | null | undefined;
    const [editando, setEditando] = useState(false);
    const [texto, setTexto] = useState("");
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState("");

    function abrir() {
        setTexto(tipo === "texto" ? String(atual ?? "") : numero(Number(atual ?? 0)));
        setErro("");
        setEditando(true);
    }

    async function salvar() {
        let valor: ValorCelula;
        if (tipo === "texto") {
            valor = texto;
            if (valor === (atual ?? "")) return setEditando(false);
        } else {
            const n = lerValor(texto);
            if (n == null) return setErro("Valor inválido");
            if (n === Number(atual ?? 0)) return setEditando(false);
            valor = n;
        }
        setSalvando(true);
        setErro("");
        try {
            await onSalvar(linha, campo, valor);
            setEditando(false);
        } catch (e) {
            setErro(e instanceof Error ? e.message : "Erro ao gravar.");
        } finally {
            setSalvando(false);
        }
    }

    function teclas(e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
        if (e.key === "Escape") setEditando(false);
        if (e.key === "Enter" && (tipo !== "texto" || e.ctrlKey)) {
            e.preventDefault();
            salvar();
        }
    }

    if (!editando) {
        return (
            <button
                type="button"
                onClick={abrir}
                title="Clique para alterar"
                className={`group flex items-start gap-1.5 rounded px-1.5 py-0.5 hover:bg-general-badgeBg cursor-pointer ${
                    tipo === "texto"
                        ? "max-w-md text-left text-xs text-gray-600"
                        : `ml-auto ${campo === "valorPremio" ? "font-semibold text-general-textStrong" : "text-gray-700"}`
                }`}
            >
                <span className={tipo === "texto" ? "line-clamp-3" : "whitespace-nowrap"}>{exibir(tipo, atual)}</span>
                <Pencil size={12} className="mt-0.5 shrink-0 text-general-textMuted opacity-0 group-hover:opacity-100" />
            </button>
        );
    }

    const classeCampo = "rounded border border-indigo-300 px-2 text-sm focus:outline-none focus:border-indigo-500";
    return (
        <div className="flex flex-col gap-1">
            <div className={`flex gap-1 ${tipo === "texto" ? "flex-col items-start" : "items-center"}`}>
                {tipo === "texto" ? (
                    <textarea
                        autoFocus
                        rows={4}
                        value={texto}
                        onChange={(e) => setTexto(e.target.value)}
                        onKeyDown={teclas}
                        disabled={salvando}
                        className={`${classeCampo} w-80 py-1 text-xs`}
                    />
                ) : (
                    <input
                        autoFocus
                        value={texto}
                        onChange={(e) => setTexto(e.target.value)}
                        onKeyDown={teclas}
                        disabled={salvando}
                        className={`${classeCampo} h-8 w-28 text-right`}
                    />
                )}
                <div className="flex gap-1">
                    <button
                        type="button"
                        onClick={salvar}
                        disabled={salvando}
                        className="h-8 rounded bg-general-indigo px-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                    >
                        {salvando ? "..." : "Gravar"}
                    </button>
                    <button
                        type="button"
                        onClick={() => setEditando(false)}
                        disabled={salvando}
                        className="h-8 rounded px-2 text-xs text-general-textMuted hover:bg-gray-100 cursor-pointer"
                    >
                        Cancelar
                    </button>
                </div>
            </div>
            {erro && <span className="max-w-xs text-xs text-red-500">{erro}</span>}
        </div>
    );
}

interface ConferenciaBaseProps {
    resultado: CalculoComissaoResultado | null;
    carregando: boolean;
    erro: string;
    onRecarregar: () => void;
    onAlterarCampo: (linha: CalculoComissaoLinha, campo: CampoEditavelBase, valor: ValorCelula) => Promise<void>;
}

/** Aba "Base" da conferência: o resultado por pessoa e KPI; prêmio, apurado, meta, % realizado e log editáveis. */
export function ConferenciaBase({ resultado, carregando, erro, onRecarregar, onAlterarCampo }: ConferenciaBaseProps) {
    const [busca, setBusca] = useState("");
    const [tipoPessoa, setTipoPessoa] = useState("");
    const [somenteComPremio, setSomenteComPremio] = useState(false);
    const [limite, setLimite] = useState(LINHAS_POR_PAGINA);

    const linhas = resultado?.linhas ?? [];

    const tipos = useMemo(
        () => Array.from(new Set(linhas.map((l) => l.tipoPessoa ?? "").filter(Boolean))).sort(),
        [linhas]
    );

    const filtradas = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        return linhas.filter((l) => {
            if (tipoPessoa && l.tipoPessoa !== tipoPessoa) return false;
            if (somenteComPremio && !l.valorPremio) return false;
            if (!termo) return true;
            return (
                String(l.idPessoa).includes(termo) ||
                (l.pessoa ?? "").toLowerCase().includes(termo) ||
                (l.supervisor ?? "").toLowerCase().includes(termo) ||
                (l.codigoKpi ?? "").toLowerCase().includes(termo) ||
                (l.descricaoKpi ?? "").toLowerCase().includes(termo) ||
                (l.nomeKpi ?? "").toLowerCase().includes(termo)
            );
        });
    }, [linhas, busca, tipoPessoa, somenteComPremio]);

    const resumo = useMemo(() => {
        const porPessoa = new Map<number, number>();
        for (const l of filtradas) porPessoa.set(l.idPessoa, (porPessoa.get(l.idPessoa) ?? 0) + l.valorPremio);
        const total = filtradas.reduce((s, l) => s + l.valorPremio, 0);
        const semPremio = Array.from(porPessoa.values()).filter((v) => v === 0).length;
        const maior = Math.max(0, ...porPessoa.values());
        return { total, pessoas: porPessoa.size, semPremio, maior };
    }, [filtradas]);

    if (carregando) return <p className="py-6 text-center text-sm text-general-textMuted">Carregando a base...</p>;
    if (erro) return <p className="py-6 text-center text-sm text-red-500">{erro}</p>;
    if (!resultado) return <p className="py-6 text-center text-sm text-general-textMuted">Selecione uma competência.</p>;

    return (
        <div className="flex flex-col gap-4 min-w-0">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Indicador rotulo="Total de premiação" valor={moeda(resumo.total)} destaque />
                <Indicador rotulo="Pessoas" valor={resumo.pessoas.toLocaleString("pt-BR")} />
                <Indicador rotulo="Maior premiação" valor={moeda(resumo.maior)} />
                <Indicador rotulo="Pessoas sem prêmio" valor={resumo.semPremio.toLocaleString("pt-BR")} />
            </div>

            <div className="flex flex-wrap items-center gap-3">
                <label className="flex flex-1 min-w-60 items-center gap-2 rounded-lg border border-general-cardBorder bg-white px-3 py-2">
                    <Search size={16} className="text-general-textMuted shrink-0" />
                    <input
                        value={busca}
                        onChange={(e) => {
                            setBusca(e.target.value);
                            setLimite(LINHAS_POR_PAGINA);
                        }}
                        placeholder="Pessoa, supervisor, código ou KPI..."
                        className="w-full bg-transparent text-sm outline-none"
                    />
                </label>
                <select
                    value={tipoPessoa}
                    onChange={(e) => setTipoPessoa(e.target.value)}
                    className="h-10 rounded-lg border border-general-cardBorder bg-white px-3 text-sm"
                >
                    <option value="">Todos os tipos de pessoa</option>
                    {tipos.map((t) => (
                        <option key={t} value={t}>
                            {t}
                        </option>
                    ))}
                </select>
                <label className="flex items-center gap-2 text-sm text-general-textStrong">
                    <input type="checkbox" checked={somenteComPremio} onChange={(e) => setSomenteComPremio(e.target.checked)} />
                    Só com prêmio
                </label>
                <button
                    type="button"
                    onClick={onRecarregar}
                    title="Consultar de novo no banco"
                    className="flex h-10 items-center gap-2 rounded-lg border border-general-buttonBorder bg-white px-3 text-sm font-semibold text-general-buttonText hover:bg-gray-50 cursor-pointer"
                >
                    <RotateCcw size={14} /> Recarregar
                </button>
            </div>

            {resultado.truncado && (
                <p className="rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-700">
                    A API devolveu só parte das linhas ({resultado.linhas.length} de {resultado.totalLinhas}).
                </p>
            )}

            <div className="overflow-x-auto rounded-lg border border-general-cardBorder bg-white">
                <table className="w-full border-collapse text-sm">
                    <thead>
                        <tr className="bg-indigo-950 text-xs font-bold uppercase tracking-wide text-white">
                            {[
                                "ID pessoa", "Pessoa", "Supervisor", "Gerente", "Tipo pessoa", "Código KPI", "Descrição KPI",
                                "Valor prêmio", "Valor apurado", "Valor meta", "% realizado", "Log cálculo", "Data cálculo", "ID meta", "Nome KPI",
                            ].map((h) => (
                                <th key={h} className="px-3 py-3 text-left whitespace-nowrap">{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {filtradas.length === 0 ? (
                            <tr>
                                <td colSpan={15}className="px-4 py-6 text-center text-gray-400">Nenhuma linha encontrada.</td>
                            </tr>
                        ) : (
                            filtradas.slice(0, limite).map((l) => (
                                <tr key={chaveLinhaBase(l)} className="border-b border-gray-100 hover:bg-gray-50 align-top">
                                    <td className="px-3 py-2 text-gray-700">{l.idPessoa}</td>
                                    <td className="px-3 py-2 text-gray-700">{l.pessoa?.trim() ?? "-"}</td>
                                    <td className="px-3 py-2 text-gray-700">{l.supervisor ?? "-"}</td>
                                    <td className="px-3 py-2 text-gray-700">{l.gerente ?? "-"}</td>
                                    <td className="px-3 py-2 text-gray-700">{l.tipoPessoa ?? "-"}</td>
                                    <td className="px-3 py-2 text-gray-700">{l.codigoKpi ?? "-"}</td>
                                    <td className="px-3 py-2 text-gray-700">{l.descricaoKpi ?? "-"}</td>
                                    <td className="px-3 py-2">
                                        <CelulaEditavel linha={l} campo="valorPremio" tipo="moeda" onSalvar={onAlterarCampo} />
                                    </td>
                                    <td className="px-3 py-2">
                                        <CelulaEditavel linha={l} campo="valorApurado" tipo="numero" onSalvar={onAlterarCampo} />
                                    </td>
                                    <td className="px-3 py-2">
                                        <CelulaEditavel linha={l} campo="valorMeta" tipo="numero" onSalvar={onAlterarCampo} />
                                    </td>
                                    <td className="px-3 py-2">
                                        <CelulaEditavel linha={l} campo="realizado" tipo="numero" onSalvar={onAlterarCampo} />
                                    </td>
                                    <td className="px-3 py-2 min-w-64">
                                        <CelulaEditavel linha={l} campo="logCalculo" tipo="texto" onSalvar={onAlterarCampo} />
                                    </td>
                                    <td className="px-3 py-2 whitespace-nowrap text-gray-700">
                                        {l.dataCalculo ? dayjs(l.dataCalculo).format("DD/MM/YYYY HH:mm") : "-"}
                                    </td>
                                    <td className="px-3 py-2 text-gray-700">{l.idMeta ?? "-"}</td>
                                    <td className="px-3 py-2 text-gray-700">{l.nomeKpi ?? "-"}</td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            <div className="flex items-center justify-between text-sm text-general-textMuted">
                <span>
                    {Math.min(limite, filtradas.length).toLocaleString("pt-BR")} de {filtradas.length.toLocaleString("pt-BR")} linhas
                </span>
                {filtradas.length > limite && (
                    <button
                        type="button"
                        onClick={() => setLimite((v) => v + LINHAS_POR_PAGINA)}
                        className="rounded-lg border border-general-buttonBorder bg-white px-3 py-1.5 font-semibold text-general-buttonText hover:bg-gray-50 cursor-pointer"
                    >
                        Mostrar mais
                    </button>
                )}
            </div>
        </div>
    );
}
