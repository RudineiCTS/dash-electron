import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { FiSearch, FiX } from "react-icons/fi";
import { TelevendasPessoa } from "../../interfaces/ExclusivaCadastro";
import { listarTelevendas } from "../../services/exclusivaCadastro";

interface SeletorTelevendasProps {
  /** Pessoa escolhida (null = nenhuma). */
  selecionada: { idPessoa: number; nome: string } | null;
  /** Códigos que já estão cadastrados (sem data fim) no tipo escolhido: aparecem marcados na lista. */
  jaCadastradas: Set<number>;
  /** Na alteração a pessoa não muda: só mostra quem é. */
  travado?: boolean;
  onEscolher: (pessoa: TelevendasPessoa) => void;
  onLimpar: () => void;
}

const data = (valor: string | null) => (valor ? dayjs(valor).format("DD/MM/YYYY") : "—");

/** Busca no cadastro do Televendas (nome, código ou usuário) e devolve a pessoa escolhida. */
export function SeletorTelevendas({ selecionada, jaCadastradas, travado, onEscolher, onLimpar }: SeletorTelevendasProps) {
  const [busca, setBusca] = useState("");
  const [somenteAtivos, setSomenteAtivos] = useState(true);
  const [aberto, setAberto] = useState(false);
  const [resultados, setResultados] = useState<TelevendasPessoa[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!aberto || selecionada) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setCarregando(true);
      setErro("");
      try {
        setResultados(await listarTelevendas({ busca, somenteAtivos }, controller.signal));
      } catch (e) {
        if (controller.signal.aborted) return;
        setResultados([]);
        setErro(e instanceof Error ? e.message : "Erro ao buscar as pessoas.");
      } finally {
        if (!controller.signal.aborted) setCarregando(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [busca, somenteAtivos, aberto, selecionada]);

  if (selecionada) {
    return (
      <div className="flex h-10 items-center justify-between gap-2 rounded-md border border-indigo-200 bg-white px-3 text-sm font-semibold text-indigo-950">
        <span className="truncate">
          {selecionada.nome || "Sem nome"} <span className="text-xs font-normal text-gray-400">#{selecionada.idPessoa}</span>
        </span>
        {!travado && (
          <button type="button" title="Trocar pessoa" onClick={onLimpar} className="text-gray-400 hover:text-gray-700 cursor-pointer">
            <FiX />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="flex h-10 items-center gap-2 rounded-md border border-gray-200 bg-white px-3 focus-within:border-indigo-400">
        <FiSearch className="shrink-0 text-gray-400" />
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          onFocus={() => setAberto(true)}
          placeholder="Buscar por nome, código ou usuário do Televendas"
          className="w-full bg-transparent text-sm font-medium normal-case text-gray-700 outline-none"
        />
      </div>

      {aberto && (
        <div className="absolute z-20 mt-1 w-full min-w-[420px] rounded-lg border border-gray-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2 text-xs normal-case text-gray-500">
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" checked={somenteAtivos} onChange={(e) => setSomenteAtivos(e.target.checked)} />
              Somente ativos
            </label>
            <button type="button" onClick={() => setAberto(false)} className="font-semibold text-indigo-950 hover:underline cursor-pointer">
              Fechar
            </button>
          </div>

          <ul className="max-h-64 overflow-y-auto">
            {carregando && <li className="px-3 py-3 text-sm normal-case text-gray-400">Buscando...</li>}
            {erro && <li className="px-3 py-3 text-sm normal-case text-red-600">{erro}</li>}
            {!carregando && !erro && resultados.length === 0 && (
              <li className="px-3 py-3 text-sm normal-case text-gray-400">Nenhuma pessoa do Televendas encontrada.</li>
            )}
            {!carregando &&
              resultados.map((p) => {
                const cadastrada = jaCadastradas.has(p.idPessoa);
                return (
                  <li key={p.idPessoa}>
                    <button
                      type="button"
                      disabled={cadastrada}
                      onClick={() => {
                        onEscolher(p);
                        setAberto(false);
                      }}
                      className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm normal-case hover:bg-indigo-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-gray-700">{p.nome ?? "Sem nome"}</span>
                        <span className="block text-xs text-gray-400">
                          #{p.idPessoa}
                          {p.idUsuario ? ` · ${p.idUsuario}` : ""} · contratação {data(p.dataContratacao)}
                          {p.dataDemissao ? ` · demissão ${data(p.dataDemissao)}` : ""}
                        </span>
                      </span>
                      <span className="flex shrink-0 gap-1 text-[10px] font-bold uppercase">
                        {cadastrada && <span className="rounded-full bg-orange-100 px-2 py-0.5 text-orange-600">Já cadastrada</span>}
                        <span className={`rounded-full px-2 py-0.5 ${p.ativo ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"}`}>
                          {p.ativo ? "Ativo" : "Inativo"}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
          </ul>
        </div>
      )}
    </div>
  );
}
