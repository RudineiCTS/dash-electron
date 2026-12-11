import { useEffect, useMemo, useRef, useState } from "react";
import dayjs from "dayjs";
import { FiAlertTriangle, FiEdit2, FiPlus, FiSlash, FiTrash2 } from "react-icons/fi";
import { ExclusivaCadastro, ExclusivaSituacao } from "../../interfaces/ExclusivaCadastro";
import { useExclusivaCadastro } from "../../hook/useExclusivaCadastro";
import { TIPOS_EXCLUSIVAS } from "../../hook/useImportacaoExclusivas";
import { SeletorTelevendas } from "./SeletorTelevendas";
import { capturaMesEscolhido } from "../../utils/gerarMeses";

const MESES_PADRAO = 3;

const estiloInput =
  "h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm font-medium text-gray-700 focus:border-indigo-400 focus:outline-none disabled:opacity-50";

const SITUACOES: Record<ExclusivaSituacao, { rotulo: string; classe: string }> = {
  "em-minimo-garantido": { rotulo: "Em mínimo garantido", classe: "bg-emerald-100 text-emerald-700" },
  "fora-do-minimo-garantido": { rotulo: "Fora do mínimo garantido", classe: "bg-gray-100 text-gray-600" },
  "nao-iniciada": { rotulo: "Ainda não iniciada", classe: "bg-sky-100 text-sky-700" },
  encerrada: { rotulo: "Encerrada", classe: "bg-red-100 text-red-600" },
};

const data = (valor: string | null) => (valor ? dayjs(valor).format("DD/MM/YYYY") : "—");

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-gray-400">
      {rotulo}
      {children}
    </label>
  );
}

interface FormState {
  id: number | null;
  idPessoa: string;
  nome: string;
  idTipoPessoa: number;
  dataInicio: string;
  dataFim: string;
  meses: string;
  observacao: string;
}

const formVazio = (idTipoPessoa: number): FormState => ({
  id: null,
  idPessoa: "",
  nome: "",
  idTipoPessoa,
  dataInicio: dayjs().format("YYYY-MM-DD"),
  dataFim: "",
  meses: String(MESES_PADRAO),
  observacao: "",
});

interface ExclusivasCadastroProps {
  /** Competência escolhida no topo da tela ("Dezembro / 2026"): é a data de referência da situação. */
  competencia: string;
}

/** Aba "Exclusivas": quem é exclusiva de qual tipo, desde quando, e se ainda está nos meses de mínimo garantido. */
export function ExclusivasCadastro({ competencia }: ExclusivasCadastroProps) {
  const [filtroTipo, setFiltroTipo] = useState<number | null>(null);
  const [mostrarInativas, setMostrarInativas] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState("");
  const [erroAcao, setErroAcao] = useState("");
  const formRef = useRef<HTMLElement | null>(null);

  // o formulário fica acima da tabela: ao abrir (novo ou alterar uma linha lá embaixo) traz ele para a vista
  const formAberto = form !== null;
  const formId = form?.id ?? null;
  useEffect(() => {
    if (formAberto) formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [formAberto, formId]);

  const mes = capturaMesEscolhido(competencia);
  const { lista, carregando, erro, salvar, excluir } = useExclusivaCadastro({
    referencia: mes?.dataInicio ?? null,
    idTipoPessoa: filtroTipo,
  });

  const itens = useMemo(() => {
    const todos = lista?.itens ?? [];
    return mostrarInativas ? todos : todos.filter((i) => i.situacao !== "encerrada" && i.situacao !== "nao-iniciada");
  }, [lista, mostrarInativas]);

  const contagem = useMemo(() => {
    const c: Record<ExclusivaSituacao, number> = {
      "em-minimo-garantido": 0,
      "fora-do-minimo-garantido": 0,
      "nao-iniciada": 0,
      encerrada: 0,
    };
    (lista?.itens ?? []).forEach((i) => (c[i.situacao] += 1));
    return c;
  }, [lista]);

  function editar(item: ExclusivaCadastro) {
    setErroForm("");
    setForm({
      id: item.id,
      idPessoa: String(item.idPessoa),
      nome: item.nomePessoa ?? "",
      idTipoPessoa: item.idTipoPessoa,
      dataInicio: dayjs(item.dataInicio).format("YYYY-MM-DD"),
      dataFim: item.dataFim ? dayjs(item.dataFim).format("YYYY-MM-DD") : "",
      meses: String(item.mesesMinimoGarantido),
      observacao: item.observacao ?? "",
    });
  }

  /** Códigos já cadastrados (sem data fim) no tipo do formulário: o seletor marca e bloqueia. */
  const jaCadastradas = useMemo(
    () =>
      new Set(
        (lista?.itens ?? [])
          .filter((i) => form && i.idTipoPessoa === form.idTipoPessoa && !i.dataFim && i.id !== form.id)
          .map((i) => i.idPessoa)
      ),
    [lista, form]
  );

  async function gravar() {
    if (!form) return;
    const idPessoa = Number(form.idPessoa);
    const meses = Number(form.meses);
    if (!Number.isInteger(idPessoa) || idPessoa <= 0) return setErroForm("Escolha a pessoa do Televendas.");
    if (!form.dataInicio) return setErroForm("Informe a data de início.");
    if (!Number.isInteger(meses) || meses < 0) return setErroForm("Meses de mínimo garantido inválido.");

    setSalvando(true);
    setErroForm("");
    try {
      await salvar(
        {
          idPessoa,
          idTipoPessoa: form.idTipoPessoa,
          dataInicio: form.dataInicio,
          dataFim: form.dataFim || null,
          mesesMinimoGarantido: meses,
          observacao: form.observacao.trim() || null,
        },
        form.id
      );
      setForm(null);
    } catch (e) {
      setErroForm(e instanceof Error ? e.message : "Erro ao salvar a exclusiva.");
    } finally {
      setSalvando(false);
    }
  }

  async function encerrarHoje(item: ExclusivaCadastro) {
    setErroAcao("");
    try {
      await salvar(
        {
          idPessoa: item.idPessoa,
          idTipoPessoa: item.idTipoPessoa,
          dataInicio: dayjs(item.dataInicio).format("YYYY-MM-DD"),
          dataFim: dayjs().format("YYYY-MM-DD"),
          mesesMinimoGarantido: item.mesesMinimoGarantido,
          observacao: item.observacao,
        },
        item.id
      );
    } catch (e) {
      setErroAcao(e instanceof Error ? e.message : "Erro ao encerrar a exclusiva.");
    }
  }

  async function remover(item: ExclusivaCadastro) {
    if (!window.confirm(`Excluir o cadastro de ${item.nomePessoa ?? item.idPessoa} (${item.tipoPessoaNome})? Para só encerrar, use "Encerrar".`)) return;
    setErroAcao("");
    try {
      await excluir(item.id);
    } catch (e) {
      setErroAcao(e instanceof Error ? e.message : "Erro ao excluir a exclusiva.");
    }
  }

  return (
    <div className="flex flex-col gap-5 px-6 pb-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-bold text-indigo-950">Exclusivas e mínimo garantido</h3>
          <p className="max-w-3xl text-xs text-gray-500">
            Quem está cadastrada aqui entra no script de "Importar metas exclusivas" do tipo correspondente (só as ativas
            na competência do período). O mínimo garantido vale por {MESES_PADRAO} meses a partir da data de início, e a
            situação abaixo é calculada para <strong>{competencia}</strong> (competência escolhida no topo).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setErroForm("");
            setForm(formVazio(filtroTipo ?? TIPOS_EXCLUSIVAS[0].id));
          }}
          disabled={lista?.tabelaExiste === false}
          className="flex h-10 items-center gap-2 rounded-lg bg-orange-500 px-4 text-sm font-bold text-white hover:bg-orange-600 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FiPlus /> Nova exclusiva
        </button>
      </div>

      {lista && !lista.tabelaExiste && (
        <p className="flex items-start gap-2 rounded-lg border border-orange-300 bg-orange-50 px-3 py-2 text-sm text-orange-800">
          <FiAlertTriangle className="mt-0.5 shrink-0" />
          <span>
            A tabela de exclusivas ainda não existe no banco. Rode o script <code>docs/sql/tblTelevendasExclusivaCadastroCompass.sql</code>{" "}
            da API no GS300GP. Enquanto isso, o script de metas usa as listas fixas de vendedores.
          </span>
        </p>
      )}

      {form && (
        <section ref={formRef} className="flex flex-col gap-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
          <h4 className="text-sm font-bold text-indigo-950">{form.id ? "Alterar exclusiva" : "Nova exclusiva"}</h4>
          <div className="grid gap-3 md:grid-cols-4">
            <div className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-gray-400">
              Pessoa do Televendas
              <SeletorTelevendas
                selecionada={form.idPessoa ? { idPessoa: Number(form.idPessoa), nome: form.nome } : null}
                jaCadastradas={jaCadastradas}
                travado={form.id !== null}
                onEscolher={(p) => {
                  setErroForm("");
                  setForm((f) => (f ? { ...f, idPessoa: String(p.idPessoa), nome: p.nome ?? "" } : f));
                }}
                onLimpar={() => setForm({ ...form, idPessoa: "", nome: "" })}
              />
            </div>
            <Campo rotulo="Tipo (código da exclusiva)">
              <select
                value={form.idTipoPessoa}
                onChange={(e) => setForm({ ...form, idTipoPessoa: Number(e.target.value) })}
                className={estiloInput}
              >
                {TIPOS_EXCLUSIVAS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.id} · {t.nome}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Início da exclusividade">
              <input type="date" value={form.dataInicio} onChange={(e) => setForm({ ...form, dataInicio: e.target.value })} className={estiloInput} />
            </Campo>
            <Campo rotulo="Meses de mínimo garantido">
              <input value={form.meses} onChange={(e) => setForm({ ...form, meses: e.target.value })} inputMode="numeric" className={`${estiloInput} text-right`} />
            </Campo>
            <Campo rotulo="Fim (se deixou de ser exclusiva)">
              <input type="date" value={form.dataFim} onChange={(e) => setForm({ ...form, dataFim: e.target.value })} className={estiloInput} />
            </Campo>
            <div className="md:col-span-3">
              <Campo rotulo="Observação">
                <input value={form.observacao} maxLength={200} onChange={(e) => setForm({ ...form, observacao: e.target.value })} className={estiloInput} />
              </Campo>
            </div>
          </div>

          {erroForm && <p className="text-sm font-medium text-red-600">{erroForm}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setForm(null)}
              disabled={salvando}
              className="h-10 rounded-lg border border-gray-300 px-4 text-sm font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={gravar}
              disabled={salvando}
              className="h-10 rounded-lg bg-indigo-950 px-5 text-sm font-bold text-white hover:bg-indigo-900 cursor-pointer disabled:opacity-50"
            >
              {salvando ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-end gap-4">
        <div className="w-64">
          <Campo rotulo="Tipo">
            <select
              value={filtroTipo ?? ""}
              onChange={(e) => setFiltroTipo(e.target.value ? Number(e.target.value) : null)}
              className={estiloInput}
            >
              <option value="">Todos os tipos</option>
              {TIPOS_EXCLUSIVAS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id} · {t.nome}
                </option>
              ))}
            </select>
          </Campo>
        </div>
        <label className="flex h-10 items-center gap-2 text-sm font-medium text-gray-700">
          <input type="checkbox" checked={mostrarInativas} onChange={(e) => setMostrarInativas(e.target.checked)} />
          Mostrar encerradas e não iniciadas
        </label>
        <div className="ml-auto flex flex-wrap gap-2 text-xs font-semibold">
          {(Object.keys(SITUACOES) as ExclusivaSituacao[]).map((s) => (
            <span key={s} className={`rounded-full px-3 py-1 ${SITUACOES[s].classe}`}>
              {SITUACOES[s].rotulo}: {contagem[s]}
            </span>
          ))}
        </div>
      </div>

      {erro && <p className="text-sm font-medium text-red-600">{erro}</p>}
      {erroAcao && <p className="text-sm font-medium text-red-600">{erroAcao}</p>}

      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="bg-gray-50 text-[11px] font-bold uppercase tracking-wide text-gray-400">
            <tr>
              <th className="px-3 py-2">Pessoa</th>
              <th className="px-3 py-2">Tipo</th>
              <th className="px-3 py-2">Início</th>
              <th className="px-3 py-2">Mín. garantido até</th>
              <th className="px-3 py-2">Situação em {competencia}</th>
              <th className="px-3 py-2">Observação</th>
              <th className="px-3 py-2 text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {carregando && (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-gray-400">
                  Carregando...
                </td>
              </tr>
            )}
            {!carregando && itens.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-gray-400">
                  {lista?.tabelaExiste === false ? "Tabela ainda não criada." : "Nenhuma exclusiva cadastrada para o filtro."}
                </td>
              </tr>
            )}
            {!carregando &&
              itens.map((item) => {
                const situacao = SITUACOES[item.situacao];
                return (
                  <tr key={item.id} className="border-t border-gray-100">
                    <td className="px-3 py-2 font-semibold text-gray-700">
                      {item.nomePessoa ?? "—"}
                      <span className="ml-2 text-xs font-normal text-gray-400">#{item.idPessoa}</span>
                    </td>
                    <td className="px-3 py-2 text-gray-600">
                      {item.idTipoPessoa} · {item.tipoPessoaNome}
                    </td>
                    <td className="px-3 py-2 text-gray-600">{data(item.dataInicio)}</td>
                    <td className="px-3 py-2 text-gray-600">
                      {data(item.garantidoAte)}
                      <span className="ml-1 text-xs text-gray-400">({item.mesesMinimoGarantido} m)</span>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${situacao.classe}`}>{situacao.rotulo}</span>
                      {item.dataFim && <span className="ml-2 text-xs text-gray-400">até {data(item.dataFim)}</span>}
                    </td>
                    <td className="px-3 py-2 text-gray-500">{item.observacao ?? ""}</td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        <button type="button" title="Alterar" onClick={() => editar(item)} className="rounded p-2 text-gray-500 hover:bg-gray-100 cursor-pointer">
                          <FiEdit2 size={14} />
                        </button>
                        {!item.dataFim && (
                          <button type="button" title="Encerrar hoje" onClick={() => encerrarHoje(item)} className="rounded p-2 text-gray-500 hover:bg-gray-100 cursor-pointer">
                            <FiSlash size={14} />
                          </button>
                        )}
                        <button type="button" title="Excluir" onClick={() => remover(item)} className="rounded p-2 text-red-500 hover:bg-red-50 cursor-pointer">
                          <FiTrash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
