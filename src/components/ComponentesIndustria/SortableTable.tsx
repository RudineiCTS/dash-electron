import React, { useMemo, useState } from "react";

export interface TableColumn<T> {
    key: string;
    header: string;
    align?: "left" | "right" | "center";
    render: (row: T, index: number) => React.ReactNode;
    /** valor usado na ordenação; sem ele a coluna não ordena */
    sortValue?: (row: T) => number | string;
    /** classes extras da célula */
    className?: string;
}

interface SortableTableProps<T> {
    columns: TableColumn<T>[];
    rows: T[];
    rowKey: (row: T, index: number) => string | number;
    /** linhas fixas ao final (ex.: Média / Total) */
    footer?: React.ReactNode;
    maxHeight?: number;
    emptyMessage?: string;
}

const alignClass = { left: "text-left", right: "text-right", center: "text-center" } as const;

export function SortableTable<T>({
    columns,
    rows,
    rowKey,
    footer,
    maxHeight,
    emptyMessage = "Sem dados para o filtro selecionado",
}: SortableTableProps<T>) {
    const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(null);

    const sorted = useMemo(() => {
        if (!sort) return rows;
        const column = columns.find((c) => c.key === sort.key);
        if (!column?.sortValue) return rows;
        const get = column.sortValue;
        return [...rows].sort((a, b) => {
            const va = get(a);
            const vb = get(b);
            const cmp = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), "pt-BR");
            return sort.dir === "asc" ? cmp : -cmp;
        });
    }, [rows, columns, sort]);

    function toggleSort(column: TableColumn<T>) {
        if (!column.sortValue) return;
        setSort((prev) => {
            if (prev?.key !== column.key) return { key: column.key, dir: "desc" };
            if (prev.dir === "desc") return { key: column.key, dir: "asc" };
            return null;
        });
    }

    if (rows.length === 0) {
        return <div className="flex h-24 items-center justify-center text-sm text-gray-400">{emptyMessage}</div>;
    }

    return (
        <div className="overflow-auto" style={maxHeight ? { maxHeight } : undefined}>
            <table className="w-full border-collapse text-xs">
                <thead className="sticky top-0 z-[1] bg-white">
                    <tr className="border-b border-gray-200">
                        {columns.map((c) => {
                            const active = sort?.key === c.key;
                            return (
                                <th
                                    key={c.key}
                                    onClick={() => toggleSort(c)}
                                    className={`whitespace-nowrap px-2 py-2 font-medium text-gray-400 ${alignClass[c.align ?? "left"]} ${
                                        c.sortValue ? "cursor-pointer select-none hover:text-other-secondaryBlue" : ""
                                    }`}
                                >
                                    {c.header}
                                    {active && <span className="ml-1">{sort?.dir === "asc" ? "▲" : "▼"}</span>}
                                </th>
                            );
                        })}
                    </tr>
                </thead>
                <tbody>
                    {sorted.map((row, i) => (
                        <tr key={rowKey(row, i)} className="border-b border-gray-100 hover:bg-gray-50">
                            {columns.map((c) => (
                                <td key={c.key} className={`px-2 py-1.5 text-gray-700 ${alignClass[c.align ?? "left"]} ${c.className ?? ""}`}>
                                    {c.render(row, i)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
                {footer && <tfoot className="border-t-2 border-gray-200 font-semibold text-gray-800">{footer}</tfoot>}
            </table>
        </div>
    );
}

/** Célula de variação % com cor (verde alta / vermelho queda). */
export const DeltaCell: React.FC<{ value: number | null }> = ({ value }) => {
    if (value == null) return <span className="text-gray-300">—</span>;
    const positive = value >= 0;
    return (
        <span className={positive ? "text-green-600" : "text-red-600"}>
            {positive ? "▲" : "▼"} {Math.abs(value).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%
        </span>
    );
};

const ABC_STYLES = { A: "bg-green-100 text-green-700", B: "bg-yellow-100 text-yellow-700", C: "bg-gray-100 text-gray-600" } as const;

export const AbcBadge: React.FC<{ value: "A" | "B" | "C" }> = ({ value }) => (
    <span className={`inline-block w-6 rounded-md py-0.5 text-center text-[11px] font-semibold ${ABC_STYLES[value]}`}>{value}</span>
);
