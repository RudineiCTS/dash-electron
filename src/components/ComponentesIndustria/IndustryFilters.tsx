import React, { useEffect, useMemo, useRef, useState } from "react";
import dayjs from "dayjs";
import { IndustryDateType, IndustryLookupItem, IndustryLookups, IndustryReportFilter } from "../../interfaces/IndustryReport";
import { searchIndustryProducts } from "../../services/industryReport";

const inputClasses =
    "h-10 px-3 border border-gray-200 rounded-lg bg-white text-sm text-gray-800 " +
    "outline-none transition-colors focus:border-[#dd8100] focus:ring-2 focus:ring-[#dd8100]/15";
const labelClasses = "text-[11px] font-bold uppercase tracking-wide text-gray-400";

/* -------------------------------------------------------------------------- */
/* Multi-seleção com busca                                                     */
/* -------------------------------------------------------------------------- */

interface MultiSelectProps {
    label: string;
    options: IndustryLookupItem[];
    value: number[];
    onChange: (ids: number[]) => void;
    placeholder?: string;
}

const MAX_RENDERED = 150;

const MultiSelect: React.FC<MultiSelectProps> = ({ label, options, value, onChange, placeholder = "Todos" }) => {
    const [open, setOpen] = useState(false);
    const [term, setTerm] = useState("");
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function onClickOutside(e: MouseEvent) {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        }
        document.addEventListener("mousedown", onClickOutside);
        return () => document.removeEventListener("mousedown", onClickOutside);
    }, []);

    const selected = useMemo(() => new Set(value), [value]);
    const filtered = useMemo(() => {
        const t = term.trim().toLowerCase();
        const list = t ? options.filter((o) => o.name.toLowerCase().includes(t) || String(o.id) === t) : options;
        return list;
    }, [options, term]);

    const summary =
        value.length === 0
            ? placeholder
            : value.length === 1
              ? options.find((o) => o.id === value[0])?.name ?? `#${value[0]}`
              : `${value.length} selecionados`;

    function toggle(id: number) {
        onChange(selected.has(id) ? value.filter((v) => v !== id) : [...value, id]);
    }

    return (
        <div ref={ref} className="relative flex min-w-[200px] flex-1 flex-col gap-1.5">
            <label className={labelClasses}>{label}</label>
            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                className={`${inputClasses} flex cursor-pointer items-center justify-between gap-2 text-left ${value.length ? "text-[#dd8100]" : "text-gray-500"}`}
            >
                <span className="truncate">{summary}</span>
                <span className="text-[10px] text-gray-400">▼</span>
            </button>

            {open && (
                <div className="absolute left-0 top-full z-20 mt-1 w-full min-w-[260px] rounded-lg border border-gray-200 bg-white shadow-lg">
                    <div className="border-b border-gray-100 p-2">
                        <input
                            autoFocus
                            value={term}
                            onChange={(e) => setTerm(e.target.value)}
                            placeholder="Buscar..."
                            className="h-8 w-full rounded-md border border-gray-200 px-2 text-sm outline-none focus:border-[#dd8100]"
                        />
                    </div>
                    <div className="max-h-60 overflow-auto py-1">
                        {filtered.length === 0 && <div className="px-3 py-2 text-xs text-gray-400">Nenhum resultado</div>}
                        {filtered.slice(0, MAX_RENDERED).map((o) => (
                            <label key={o.id} className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
                                <input type="checkbox" checked={selected.has(o.id)} onChange={() => toggle(o.id)} className="accent-[#dd8100]" />
                                <span className="truncate">{o.name}</span>
                            </label>
                        ))}
                        {filtered.length > MAX_RENDERED && (
                            <div className="px-3 py-1.5 text-[11px] text-gray-400">
                                Mostrando {MAX_RENDERED} de {filtered.length} — refine a busca
                            </div>
                        )}
                    </div>
                    {value.length > 0 && (
                        <div className="border-t border-gray-100 p-2 text-right">
                            <button type="button" onClick={() => onChange([])} className="cursor-pointer text-xs text-[#dd8100] hover:underline">
                                Limpar seleção
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

/* -------------------------------------------------------------------------- */
/* Busca de produtos (typeahead no servidor)                                    */
/* -------------------------------------------------------------------------- */

const ProductPicker: React.FC<{
    manufacturers: number[];
    value: IndustryLookupItem[];
    onChange: (items: IndustryLookupItem[]) => void;
}> = ({ manufacturers, value, onChange }) => {
    const [term, setTerm] = useState("");
    const [results, setResults] = useState<IndustryLookupItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function onClickOutside(e: MouseEvent) {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        }
        document.addEventListener("mousedown", onClickOutside);
        return () => document.removeEventListener("mousedown", onClickOutside);
    }, []);

    useEffect(() => {
        const t = term.trim();
        if (t.length < 2) {
            setResults([]);
            return;
        }
        const controller = new AbortController();
        const timer = setTimeout(() => {
            setLoading(true);
            searchIndustryProducts(t, manufacturers, controller.signal)
                .then(setResults)
                .catch(() => undefined)
                .finally(() => {
                    if (!controller.signal.aborted) setLoading(false);
                });
        }, 400);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [term, manufacturers]);

    const available = results.filter((r) => !value.some((v) => v.id === r.id));

    return (
        <div ref={ref} className="relative flex min-w-[240px] flex-1 flex-col gap-1.5">
            <label className={labelClasses}>Produto</label>
            <div className={`${inputClasses} flex h-auto min-h-10 flex-wrap items-center gap-1 py-1`}>
                {value.map((p) => (
                    <span key={p.id} className="flex max-w-[180px] items-center gap-1 rounded-md bg-[#dd8100]/10 px-2 py-0.5 text-xs font-medium text-[#dd8100]">
                        <span className="truncate">{p.name}</span>
                        <button type="button" className="cursor-pointer font-bold" onClick={() => onChange(value.filter((v) => v.id !== p.id))}>
                            ×
                        </button>
                    </span>
                ))}
                <input
                    value={term}
                    onChange={(e) => {
                        setTerm(e.target.value);
                        setOpen(true);
                    }}
                    onFocus={() => setOpen(true)}
                    placeholder={value.length ? "" : "Nome ou código (mín. 2 caracteres)"}
                    className="min-w-[60px] flex-1 border-none bg-transparent text-sm outline-none"
                />
            </div>
            {open && term.trim().length >= 2 && (
                <div className="absolute left-0 top-full z-20 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-gray-200 bg-white shadow-lg">
                    {loading ? (
                        <div className="px-3 py-2 text-xs text-gray-400">Buscando...</div>
                    ) : available.length === 0 ? (
                        <div className="px-3 py-2 text-xs text-gray-400">Nenhum resultado</div>
                    ) : (
                        available.map((r) => (
                            <button
                                key={r.id}
                                type="button"
                                onClick={() => {
                                    onChange([...value, r]);
                                    setTerm("");
                                    setOpen(false);
                                }}
                                className="block w-full cursor-pointer px-3 py-2 text-left text-sm hover:bg-gray-50"
                            >
                                <span className="text-gray-400">{r.id}</span> · {r.name}
                            </button>
                        ))
                    )}
                </div>
            )}
        </div>
    );
};

/* -------------------------------------------------------------------------- */
/* Painel                                                                      */
/* -------------------------------------------------------------------------- */

export interface IndustryFilterDraft {
    startDate: string;
    endDate: string;
    tipoData: IndustryDateType;
    idManufacturer: number[];
    productLine: number[];
    products: IndustryLookupItem[];
    origins: number[];
    operations: number[];
    supervisors: number[];
    sellers: number[];
    banners: number[];
    categories: number[];
    associations: number[];
}

export function defaultIndustryDraft(): IndustryFilterDraft {
    return {
        startDate: dayjs().subtract(5, "month").startOf("month").format("YYYY-MM-DD"),
        endDate: dayjs().format("YYYY-MM-DD"),
        tipoData: "dataFaturamento",
        idManufacturer: [],
        productLine: [],
        products: [],
        origins: [],
        operations: [],
        supervisors: [],
        sellers: [],
        banners: [],
        categories: [],
        associations: [],
    };
}

export function draftToFilter(d: IndustryFilterDraft): IndustryReportFilter {
    return {
        startDate: d.startDate,
        endDate: d.endDate,
        tipoData: d.tipoData,
        idManufacturer: d.idManufacturer,
        productLine: d.productLine,
        products: d.products.map((p) => p.id),
        origins: d.origins,
        operations: d.operations,
        supervisors: d.supervisors,
        sellers: d.sellers,
        banners: d.banners,
        categories: d.categories,
        associations: d.associations,
        clients: [],
    };
}

interface IndustryFiltersProps {
    lookups: IndustryLookups | null;
    loadingLookups: boolean;
    value: IndustryFilterDraft;
    onChange: (draft: IndustryFilterDraft) => void;
    onApply: () => void;
    applying: boolean;
}

const IndustryFilters: React.FC<IndustryFiltersProps> = ({ lookups, loadingLookups, value, onChange, onApply, applying }) => {
    const [error, setError] = useState("");
    const [showMore, setShowMore] = useState(false);
    const set = <K extends keyof IndustryFilterDraft>(key: K, v: IndustryFilterDraft[K]) => onChange({ ...value, [key]: v });

    function handleApply() {
        if (!value.startDate || !value.endDate || dayjs(value.startDate).isAfter(dayjs(value.endDate))) {
            setError("Selecione um período válido: a data início deve ser anterior ou igual à data fim.");
            return;
        }
        if (dayjs(value.endDate).diff(dayjs(value.startDate), "month") > 24) {
            setError("O período máximo é de 24 meses.");
            return;
        }
        if (value.idManufacturer.length === 0) {
            setError("Selecione ao menos um fabricante.");
            return;
        }
        setError("");
        onApply();
    }

    const empty: IndustryLookupItem[] = [];

    return (
        <div className="flex flex-col gap-4 rounded-2xl bg-white px-8 py-5 shadow-sm font-poppins">
            <div className="flex flex-wrap items-end gap-4">
                <div className="flex flex-col gap-1.5">
                    <label className={labelClasses}>Tipo de data</label>
                    <select value={value.tipoData} onChange={(e) => set("tipoData", e.target.value as IndustryDateType)} className={`${inputClasses} cursor-pointer`}>
                        <option value="dataFaturamento">Data de faturamento</option>
                        <option value="dataPedido">Data do pedido</option>
                    </select>
                </div>
                <div className="flex flex-col gap-1.5">
                    <label className={labelClasses}>Data início</label>
                    <input type="date" value={value.startDate} onChange={(e) => set("startDate", e.target.value)} className={inputClasses} />
                </div>
                <div className="flex flex-col gap-1.5">
                    <label className={labelClasses}>Data fim</label>
                    <input type="date" value={value.endDate} onChange={(e) => set("endDate", e.target.value)} className={inputClasses} />
                </div>
                <MultiSelect
                    label="Fabricante *"
                    placeholder={loadingLookups ? "Carregando..." : "Selecione"}
                    options={lookups?.manufacturers ?? empty}
                    value={value.idManufacturer}
                    onChange={(v) => set("idManufacturer", v)}
                />
                <MultiSelect label="Linha de produto" options={lookups?.productLines ?? empty} value={value.productLine} onChange={(v) => set("productLine", v)} />
                <MultiSelect label="Origem" options={lookups?.origins ?? empty} value={value.origins} onChange={(v) => set("origins", v)} />
            </div>

            {showMore && (
                <div className="flex flex-wrap items-end gap-4 border-t border-gray-100 pt-4">
                    <ProductPicker manufacturers={value.idManufacturer} value={value.products} onChange={(v) => set("products", v)} />
                    <MultiSelect label="Operação" options={lookups?.operations ?? empty} value={value.operations} onChange={(v) => set("operations", v)} />
                    <MultiSelect label="Supervisor atual" options={lookups?.supervisors ?? empty} value={value.supervisors} onChange={(v) => set("supervisors", v)} />
                    <MultiSelect label="Vendedor atual" options={lookups?.sellers ?? empty} value={value.sellers} onChange={(v) => set("sellers", v)} />
                    <MultiSelect label="Categoria do cliente" options={lookups?.categories ?? empty} value={value.categories} onChange={(v) => set("categories", v)} />
                    <MultiSelect label="Bandeira" options={lookups?.banners ?? empty} value={value.banners} onChange={(v) => set("banners", v)} />
                    <MultiSelect label="Associação" options={lookups?.associations ?? empty} value={value.associations} onChange={(v) => set("associations", v)} />
                </div>
            )}

            <div className="flex items-center justify-between gap-4">
                <button type="button" onClick={() => setShowMore((s) => !s)} className="cursor-pointer text-sm text-[#dd8100] hover:underline">
                    {showMore ? "Ocultar filtros avançados" : "Mais filtros (produto, operação, supervisor, vendedor, categoria, bandeira, associação)"}
                </button>
                <div className="flex items-center gap-4">
                    {error && <span className="text-sm text-red-600">{error}</span>}
                    <button
                        type="button"
                        onClick={handleApply}
                        disabled={applying}
                        className="h-10 cursor-pointer rounded-lg bg-[#dd8100] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#c27200] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {applying ? "Carregando..." : "Aplicar filtros"}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default IndustryFilters;
