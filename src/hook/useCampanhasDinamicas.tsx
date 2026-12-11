import { useCallback, useEffect, useState } from "react";
import { useUser } from "../context/UserContext";
import {
  CampanhaDinamica,
  CampanhaDinamicaResumo,
  ResultadoAtualCampanha,
  TipoScriptDinamico,
} from "../interfaces/CampanhaDinamica";
import {
  buscarCampanhaDinamica,
  buscarResultadoAtual,
  excluirScriptsDinamicos,
  executarCampanhaDinamica,
  buscarScriptFaltantes,
  listarCampanhasDinamicas,
  salvarScriptFaltantes,
  salvarScriptsDinamicos,
} from "../services/campanhaTelevendasDinamica";
import { formatCurrency } from "../utils/formateCurrency";

export interface MensagemTela {
  tipo: "ok" | "erro";
  texto: string;
}

/** Modal aberto: incluir campanha nova, só leitura (ver o script) ou edição dos dois scripts. */
/** Tela de confirmação antes de apagar o resultado e executar. */
export interface ConfirmacaoExecucao {
  campanha: CampanhaDinamicaResumo;
  /** null enquanto carrega o que está gravado hoje. */
  atual: ResultadoAtualCampanha | null;
  erro: string;
}

export type ModalCampanhaDinamica =
  | { modo: "incluir" }
  | { modo: "ver"; campanha: CampanhaDinamica; aba: TipoScriptDinamico }
  | {
      modo: "editar";
      campanha: CampanhaDinamica;
      /** Script de faltantes salvo ("" se não tem); null se não deu para carregar (o campo fica travado). */
      scriptFaltantes: string | null;
      erroFaltantes: string;
    };

function abortou(e: unknown): boolean {
  return e instanceof Error && (e.name === "AbortError" || e.name === "CanceledError");
}

const textoErro = (e: unknown, padrao: string) => (e instanceof Error && e.message ? e.message : padrao);

const segundos = (ms: number) => `${(ms / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}s`;

/**
 * Campanhas dinâmicas de televendas da competência (`competencia` = AAAA-MM): lista, inclusão, scripts e execução.
 * @param irParaCompetencia chamado depois de incluir uma campanha de outra competência, para a lista mostrá-la.
 */
export function useCampanhasDinamicas(competencia: string, irParaCompetencia: (competencia: string) => void) {
  const { userName } = useUser();
  const [campanhas, setCampanhas] = useState<CampanhaDinamicaResumo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const [modal, setModal] = useState<ModalCampanhaDinamica | null>(null);
  /** Campanha cujo script está sendo carregado / excluído (trava os botões da linha). */
  const [ocupadoId, setOcupadoId] = useState<number | null>(null);
  /** Campanha rodando agora (uma por vez na tela). */
  const [executandoId, setExecutandoId] = useState<number | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erroModal, setErroModal] = useState("");
  const [mensagem, setMensagem] = useState<MensagemTela | null>(null);
  const [confirmacao, setConfirmacao] = useState<ConfirmacaoExecucao | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    listarCampanhasDinamicas(competencia, controller.signal)
      .then(setCampanhas)
      .catch((e) => {
        if (abortou(e)) return;
        setCampanhas([]);
        setError(textoErro(e, "Erro ao carregar as campanhas dinâmicas."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [competencia, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  /** Atualiza (ou acrescenta) a linha da campanha com o que a API devolveu. */
  function atualizarLinha(c: CampanhaDinamicaResumo) {
    setCampanhas((lista) =>
      lista.some((x) => x.idCampanha === c.idCampanha)
        ? lista.map((x) => (x.idCampanha === c.idCampanha ? { ...x, ...c } : x))
        : [c, ...lista]
    );
  }

  async function abrir(
    c: CampanhaDinamicaResumo,
    montar: (campanha: CampanhaDinamica) => ModalCampanhaDinamica | Promise<ModalCampanhaDinamica>
  ) {
    setOcupadoId(c.idCampanha);
    setMensagem(null);
    setErroModal("");
    try {
      const campanha = await buscarCampanhaDinamica(c.idCampanha);
      setModal(await montar(campanha));
    } catch (e) {
      setMensagem({ tipo: "erro", texto: textoErro(e, "Erro ao abrir os scripts da campanha.") });
    } finally {
      setOcupadoId(null);
    }
  }

  const verScript = (c: CampanhaDinamicaResumo, aba: TipoScriptDinamico = "resultado") =>
    abrir(c, (campanha) => ({ modo: "ver", campanha, aba }));

  /** O script de faltantes vem de uma rota à parte: se falhar, a edição abre do mesmo jeito, só com esse campo travado. */
  async function modalEdicao(campanha: CampanhaDinamica): Promise<ModalCampanhaDinamica> {
    try {
      const scriptFaltantes = await buscarScriptFaltantes(campanha.idCampanha);
      return { modo: "editar", campanha, scriptFaltantes, erroFaltantes: "" };
    } catch (e) {
      return { modo: "editar", campanha, scriptFaltantes: null, erroFaltantes: textoErro(e, "Erro ao abrir o script de faltantes.") };
    }
  }

  const editar = (c: CampanhaDinamicaResumo) => abrir(c, modalEdicao);

  function abrirInclusao() {
    setMensagem(null);
    setErroModal("");
    setModal({ modo: "incluir" });
  }

  /** Do modal de leitura direto para a edição, sem buscar de novo. */
  async function passarParaEdicao() {
    if (modal?.modo !== "ver") return;
    setOcupadoId(modal.campanha.idCampanha);
    try {
      setModal(await modalEdicao(modal.campanha));
    } finally {
      setOcupadoId(null);
    }
  }

  function fecharModal() {
    setModal(null);
    setErroModal("");
  }

  /** Grava os scripts; `incluir` marca a campanha como dinâmica. Devolve a campanha salva ou null (erro no modal). */
  async function gravar(idCampanha: number, scriptResultado: string, scriptDetalhado: string, incluir: boolean) {
    setSalvando(true);
    setErroModal("");
    try {
      const salva = await salvarScriptsDinamicos(idCampanha, {
        scriptResultado,
        scriptDetalhado,
        usuario: userName,
        marcarDinamica: incluir,
      });
      setModal(null);
      return salva;
    } catch (e) {
      setErroModal(textoErro(e, "Erro ao salvar os scripts."));
      return null;
    } finally {
      setSalvando(false);
    }
  }

  /** Edição: grava o que mudou (resultado/detalhado numa chamada, faltantes em outra). `scriptFaltantes` null = não mexer. */
  async function salvar(scriptResultado: string, scriptDetalhado: string, scriptFaltantes: string | null) {
    if (modal?.modo !== "editar") return;
    const atual = modal;
    const idCampanha = atual.campanha.idCampanha;
    const mudouPrincipais =
      scriptResultado !== atual.campanha.scriptResultado || scriptDetalhado !== atual.campanha.scriptDetalhado;
    const mudouFaltantes = scriptFaltantes !== null && scriptFaltantes !== atual.scriptFaltantes;

    setSalvando(true);
    setErroModal("");
    let salva = atual.campanha;
    try {
      if (mudouPrincipais) {
        salva = await salvarScriptsDinamicos(idCampanha, {
          scriptResultado,
          scriptDetalhado,
          usuario: userName,
          marcarDinamica: false,
        });
      }
      if (mudouFaltantes) await salvarScriptFaltantes(idCampanha, scriptFaltantes.trim() ? scriptFaltantes : "", userName);

      setModal(null);
      atualizarLinha(salva);
      setMensagem({ tipo: "ok", texto: `Scripts da campanha ${idCampanha} salvos.` });
    } catch (e) {
      // Se o resultado/detalhado já foi gravado e só o de faltantes falhou, o modal passa a comparar com o que ficou salvo.
      if (salva !== atual.campanha) {
        atualizarLinha(salva);
        setModal({ ...atual, campanha: salva });
      }
      setErroModal(textoErro(e, "Erro ao salvar os scripts."));
    } finally {
      setSalvando(false);
    }
  }

  async function incluir(idCampanha: number, scriptResultado: string, scriptDetalhado: string, executarDepois: boolean) {
    const salva = await gravar(idCampanha, scriptResultado, scriptDetalhado, true);
    if (!salva) return;

    const mesDaCampanha = salva.dataCompetencia?.slice(0, 7);
    if (mesDaCampanha && mesDaCampanha !== competencia) irParaCompetencia(mesDaCampanha);
    else atualizarLinha(salva);

    setMensagem({ tipo: "ok", texto: `Campanha ${salva.idCampanha} incluída como dinâmica.` });
    if (executarDepois) pedirExecucao(salva);
  }

  /** Abre a tela de confirmação de exclusão (com o que está gravado hoje). Nada roda até confirmar. */
  function pedirExecucao(c: CampanhaDinamicaResumo) {
    setMensagem(null);
    setConfirmacao({ campanha: c, atual: null, erro: "" });
    buscarResultadoAtual(c.idCampanha)
      .then((atual) => setConfirmacao((x) => (x?.campanha.idCampanha === c.idCampanha ? { ...x, atual } : x)))
      .catch((e) =>
        setConfirmacao((x) =>
          x?.campanha.idCampanha === c.idCampanha
            ? { ...x, erro: textoErro(e, "Erro ao consultar o resultado atual da campanha.") }
            : x
        )
      );
  }

  const cancelarExecucao = () => setConfirmacao(null);

  /** Só é chamado pela tela de confirmação. */
  async function confirmarExecucao() {
    if (!confirmacao) return;
    const c = confirmacao.campanha;
    setConfirmacao(null);
    setExecutandoId(c.idCampanha);
    setMensagem(null);
    try {
      const r = await executarCampanhaDinamica(c.idCampanha, userName);
      atualizarLinha(r.campanha);
      setMensagem({
        tipo: "ok",
        texto:
          `Campanha ${c.idCampanha} executada em ${segundos(r.duracaoMs)}: ${r.linhasApagadas} linhas apagadas e ` +
          `${r.linhasGravadas} gravadas, ` +
          `premiação total ${formatCurrency(r.premiacaoTotal)}.`,
      });
    } catch (e) {
      setMensagem({ tipo: "erro", texto: `Campanha ${c.idCampanha}: ${textoErro(e, "Erro ao executar a campanha.")}` });
      // a API registra a falha na campanha: recarrega a linha para mostrar o status
      buscarCampanhaDinamica(c.idCampanha).then(atualizarLinha).catch(() => undefined);
    } finally {
      setExecutandoId(null);
    }
  }

  async function excluir(c: CampanhaDinamicaResumo) {
    setOcupadoId(c.idCampanha);
    setMensagem(null);
    try {
      await excluirScriptsDinamicos(c.idCampanha);
      setCampanhas((lista) =>
        lista
          .map((x) =>
            x.idCampanha === c.idCampanha
              ? {
                  ...x,
                  temScriptResultado: false,
                  temScriptDetalhado: false,
                  dataCadastro: null,
                  usuarioCadastro: null,
                  dataAlteracao: null,
                  usuarioAlteracao: null,
                  dataUltimaExecucao: null,
                  usuarioUltimaExecucao: null,
                  sucessoUltimaExecucao: null,
                  mensagemUltimaExecucao: null,
                  duracaoUltimaExecucaoMs: null,
                }
              : x
          )
          // campanha que só aparecia por ter script (não é mais dinâmica) sai da lista
          .filter((x) => x.idCampanha !== c.idCampanha || x.dinamica)
      );
      setMensagem({ tipo: "ok", texto: `Scripts da campanha ${c.idCampanha} excluídos.` });
    } catch (e) {
      setMensagem({ tipo: "erro", texto: textoErro(e, "Erro ao excluir os scripts.") });
    } finally {
      setOcupadoId(null);
    }
  }

  return {
    campanhas,
    loading,
    error,
    retry,
    modal,
    ocupadoId,
    executandoId,
    salvando,
    erroModal,
    mensagem,
    abrirInclusao,
    verScript,
    editar,
    passarParaEdicao,
    fecharModal,
    salvar,
    incluir,
    confirmacao,
    pedirExecucao,
    cancelarExecucao,
    confirmarExecucao,
    excluir,
  };
}
