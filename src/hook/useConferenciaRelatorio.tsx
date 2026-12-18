import { useCallback, useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import type { WorkBook } from "xlsx";
import { RetornoScript, ScriptCampanhaResumo, TIPO_PESSOA_ROTULO } from "../interfaces/CampanhaFarmaResultado";
import { buscarScript, executarScript, listarScripts } from "../services/campanhaFarmaResultado";
import { conferir, LinhaBase, PessoaSistema, ResultadoConferencia, resumir, ROTULO_STATUS } from "../utils/conferenciaCampanha";
import { downloadExcelMultiSheet } from "../utils/excelExport";
import {
  AbaResumo,
  aplicarDataCorte,
  CampanhaRelatorio,
  idsConferidosComoVendedor,
  lerAbaResumo,
  lerLinhasResumo,
  lerPeriodoRelatorio,
  lerPlanilhaRelatorio,
  lerVendedoresDetalhado,
  listarCampanhas,
  PeriodoRelatorio,
  sugerirColunaResumo,
} from "../utils/relatorioCampanhaMensal";

function mensagemDoErro(e: unknown, padrao: string): string {
  return e instanceof Error && e.message ? e.message : padrao;
}

interface Relatorio {
  nomeArquivo: string;
  workbook: WorkBook;
  periodo: PeriodoRelatorio | null;
  campanhas: CampanhaRelatorio[];
  supervisor: AbaResumo | null;
  gerente: AbaResumo | null;
}

/**
 * Conferência de uma campanha do relatório mensal (planilha recebida) com o script salvo da mesma campanha.
 * O script roda pela API (só leitura) com a data final trocada pela data de corte do relatório, e cada participante
 * (vendedor, grandes contas, supervisor, gerente) é comparado pelo ID: vendedores pela aba DETALHADO da campanha,
 * supervisores e gerentes pelas abas de resumo. Só o valor é comparado; o prêmio fica de fora.
 */
export function useConferenciaRelatorio() {
  const [competencia, setCompetencia] = useState(() => dayjs().format("YYYY-MM"));
  const [relatorio, setRelatorio] = useState<Relatorio | null>(null);
  const [lendo, setLendo] = useState(false);

  const [abaCampanha, setAbaCampanha] = useState("");
  const [mostrarTodas, setMostrarTodas] = useState(false);
  const [colunaSupervisor, setColunaSupervisor] = useState(-1);
  const [colunaGerente, setColunaGerente] = useState(-1);

  const [scripts, setScripts] = useState<ScriptCampanhaResumo[]>([]);
  const [carregandoScripts, setCarregandoScripts] = useState(false);
  const [idScript, setIdScript] = useState("");
  const [dataCorte, setDataCorte] = useState("");

  const [executando, setExecutando] = useState(false);
  const [retorno, setRetorno] = useState<RetornoScript | null>(null);
  /** Campanha e data de corte da última execução: mudou algo, o retorno fica desatualizado. */
  const [executadoCom, setExecutadoCom] = useState("");
  const [avisoExecucao, setAvisoExecucao] = useState("");
  const [tolerancia, setTolerancia] = useState(0.01);
  const [erro, setErro] = useState("");

  const mes = Number(competencia.slice(5, 7));
  const dataCompetencia = dayjs(`${competencia}-01`).endOf("month").format("YYYY-MM-DD");

  // scripts salvos na tela "Inserir campanha dinâmica" para a competência
  useEffect(() => {
    let ativo = true;
    setCarregandoScripts(true);
    listarScripts(competencia)
      .then((lista) => ativo && setScripts(lista))
      .catch((e) => ativo && setErro(mensagemDoErro(e, "Erro ao carregar os scripts salvos.")))
      .finally(() => ativo && setCarregandoScripts(false));
    return () => {
      ativo = false;
    };
  }, [competencia]);

  const carregarArquivo = useCallback(async (arquivo: File) => {
    setErro("");
    setLendo(true);
    try {
      const workbook = lerPlanilhaRelatorio(await arquivo.arrayBuffer());
      const campanhas = listarCampanhas(workbook);
      if (campanhas.length === 0) {
        setErro("O arquivo não tem nenhuma aba DETALHADO de campanha. Confira se é o relatório mensal de campanhas.");
        return;
      }
      const periodo = lerPeriodoRelatorio(workbook);
      setRelatorio({
        nomeArquivo: arquivo.name,
        workbook,
        periodo,
        campanhas,
        supervisor: lerAbaResumo(workbook, "SUPERVISOR"),
        gerente: lerAbaResumo(workbook, "GERENTE"),
      });
      setAbaCampanha("");
      setRetorno(null);
      if (periodo) setDataCorte(periodo.dataCorte);
    } catch {
      setErro("Não foi possível ler o arquivo. Verifique se é o relatório em .xlsb, .xlsx ou .xls.");
    } finally {
      setLendo(false);
    }
  }, []);

  const limparArquivo = useCallback(() => {
    setRelatorio(null);
    setAbaCampanha("");
    setRetorno(null);
    setErro("");
  }, []);

  /** Campanhas do relatório: por padrão só as que fecham no mês da competência. */
  const campanhasVisiveis = useMemo(() => {
    const todas = relatorio?.campanhas ?? [];
    return mostrarTodas ? todas : todas.filter((c) => c.mesFinal === mes);
  }, [relatorio, mostrarTodas, mes]);

  const campanha = relatorio?.campanhas.find((c) => c.aba === abaCampanha) ?? null;

  const escolherCampanha = useCallback(
    (aba: string) => {
      setAbaCampanha(aba);
      setRetorno(null);
      const escolhida = relatorio?.campanhas.find((c) => c.aba === aba);
      if (!escolhida || !relatorio) return;
      setColunaSupervisor(sugerirColunaResumo(relatorio.supervisor, escolhida.nome));
      setColunaGerente(sugerirColunaResumo(relatorio.gerente, escolhida.nome));
      // script salvo com nome parecido com o da campanha, se houver
      const alvo = escolhida.nome.toLowerCase();
      const parecido = scripts.find((s) => s.nome.toLowerCase().includes(alvo) || alvo.includes(s.nome.toLowerCase()));
      if (parecido) setIdScript(parecido.id);
    },
    [relatorio, scripts]
  );

  const vendedores = useMemo(
    () => (relatorio && abaCampanha ? lerVendedoresDetalhado(relatorio.workbook, abaCampanha) : null),
    [relatorio, abaCampanha]
  );

  const chaveExecucao = `${idScript}|${dataCorte}`;
  const retornoDesatualizado = !!retorno && executadoCom !== chaveExecucao;

  const executar = useCallback(async () => {
    if (!idScript) return;
    setErro("");
    setAvisoExecucao("");
    setExecutando(true);
    try {
      const salvo = await buscarScript(idScript);
      let texto = salvo.script;
      if (dataCorte) {
        const comCorte = aplicarDataCorte(texto, dataCorte);
        if (comCorte) texto = comCorte;
        else
          setAvisoExecucao(
            "O script não tem a linha DECLARE @DataFim DATE = '...': ele rodou com o período dele, sem a data de corte do relatório."
          );
      }
      setRetorno(await executarScript(texto));
      setExecutadoCom(`${idScript}|${dataCorte}`);
    } catch (e) {
      setRetorno(null);
      setErro(mensagemDoErro(e, "Erro ao executar o script."));
    } finally {
      setExecutando(false);
    }
  }, [idScript, dataCorte]);

  const sistema = useMemo<PessoaSistema[]>(
    () =>
      (retorno?.linhas ?? []).map((l) => ({
        tipoPessoa: l.tipoPessoa,
        idPessoa: l.idPessoa,
        nome: l.nomePessoa,
        valor: l.valorApurado,
        premio: 0,
      })),
    [retorno]
  );

  const saida = useMemo(() => {
    if (!relatorio || !retorno || !vendedores || vendedores.erro) return null;

    const tipos = new Map(sistema.map((p) => [p.idPessoa, p.tipoPessoa]));
    const ignorar = idsConferidosComoVendedor(vendedores.linhas, tipos);
    const base: LinhaBase[] = [...vendedores.linhas];
    if (relatorio.supervisor)
      base.push(...lerLinhasResumo(relatorio.workbook, relatorio.supervisor, colunaSupervisor, "supervisor", ignorar));
    if (relatorio.gerente)
      base.push(...lerLinhasResumo(relatorio.workbook, relatorio.gerente, colunaGerente, "gerente", ignorar));

    const avisos: string[] = [];
    if (colunaSupervisor < 0) avisos.push("Sem coluna da campanha na aba SUPERVISOR: supervisores ficaram sem valor do relatório.");
    if (colunaGerente < 0) avisos.push("Sem coluna da campanha na aba GERENTE: gerentes ficaram sem valor do relatório.");

    const conferencia = conferir(sistema, base, { tolerancia });
    return { resultados: conferencia.resultados, avisos: [...avisos, ...conferencia.avisos] };
  }, [relatorio, retorno, vendedores, sistema, colunaSupervisor, colunaGerente, tolerancia]);

  const resumo = useMemo(() => (saida ? resumir(saida.resultados) : null), [saida]);

  const baixar = useCallback(() => {
    if (!saida || !campanha) return;
    const cabecalho = ["Status", "Tipo", "ID", "Nome", "Valor sistema", "Valor relatório", "Diferença", "Observação"];
    const paraLinha = (r: ResultadoConferencia): (string | number | null)[] => [
      ROTULO_STATUS[r.status],
      r.tipoPessoa === null ? "" : TIPO_PESSOA_ROTULO[r.tipoPessoa] ?? String(r.tipoPessoa),
      r.idPessoa,
      r.nome,
      r.valorSistema,
      r.valorBase,
      r.difValor,
      r.observacao,
    ];
    const todas = saida.resultados.filter((r) => !r.zeradaForaDaBase);
    downloadExcelMultiSheet(
      [
        { name: "Divergências", rows: [cabecalho, ...todas.filter((r) => r.status !== "ok").map(paraLinha)] },
        { name: "Conferência", rows: [cabecalho, ...todas.map(paraLinha)] },
        {
          name: "Parâmetros",
          rows: [
            ["Relatório", relatorio?.nomeArquivo ?? ""],
            ["Campanha", campanha.nome],
            ["Período no relatório", campanha.periodo ?? ""],
            ["Data de corte", dataCorte ? dayjs(dataCorte).format("DD/MM/YYYY") : "período do script"],
            ["Script", scripts.find((s) => s.id === idScript)?.nome ?? ""],
            ...saida.avisos.map((a) => ["Aviso", a]),
          ],
        },
      ],
      `conferencia-relatorio-${campanha.nome.replace(/[^\w]+/g, "-").toLowerCase()}-${dayjs().format("YYYYMMDD-HHmm")}.xlsx`
    );
  }, [saida, campanha, relatorio, dataCorte, scripts, idScript]);

  return {
    competencia,
    setCompetencia,
    dataCompetencia,
    relatorio,
    lendo,
    carregarArquivo,
    limparArquivo,
    campanhasVisiveis,
    mostrarTodas,
    setMostrarTodas,
    campanha,
    escolherCampanha,
    vendedores,
    colunaSupervisor,
    setColunaSupervisor,
    colunaGerente,
    setColunaGerente,
    scripts,
    carregandoScripts,
    idScript,
    setIdScript,
    dataCorte,
    setDataCorte,
    executando,
    executar,
    retorno,
    retornoDesatualizado,
    avisoExecucao,
    tolerancia,
    setTolerancia,
    erro,
    resultados: saida?.resultados ?? [],
    avisos: saida?.avisos ?? [],
    resumo,
    baixar,
  };
}
