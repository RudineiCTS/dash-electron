import { api } from "./api";
import { erroDaApi } from "./campanhaFarmaResultado";
import {
  CampanhaDinamica,
  CampanhaDinamicaResumo,
  ExecucaoCampanhaDinamica,
  ResultadoAtualCampanha,
  RetornoDetalhado,
  SalvarScriptsDinamicosInput,
} from "../interfaces/CampanhaDinamica";

const ROTA = "campanha-televendas-dinamica";

// ── formato da API (ApiCampaignDash: CampanhaTelevendasDinamicaDto) ──
interface ResumoApi {
  idCampanha: number;
  descricao: string | null;
  dataCompetencia: string | null;
  dataInicioApuracao: string | null;
  dataFimApuracao: string | null;
  dinamica: boolean;
  temScriptResultado: boolean;
  temScriptDetalhado: boolean;
  dataCadastro: string | null;
  usuarioCadastro: string | null;
  dataAlteracao: string | null;
  usuarioAlteracao: string | null;
  dataUltimaExecucao: string | null;
  usuarioUltimaExecucao: string | null;
  sucessoUltimaExecucao: boolean | null;
  mensagemUltimaExecucao: string | null;
  duracaoUltimaExecucaoMs: number | null;
}

interface CampanhaApi extends ResumoApi {
  scriptResultado: string | null;
  scriptDetalhado: string | null;
}

interface ResultadoApi {
  success: boolean;
  notFound: boolean;
  errorMessage: string | null;
  campanha: CampanhaApi | null;
  linhasApagadas: number | null;
  linhasGravadas: number | null;
  premiacaoTotal: number | null;
  duracaoMs: number | null;
}

const soData = (v: string | null) => (v ? v.slice(0, 10) : null);

function paraResumo(c: ResumoApi): CampanhaDinamicaResumo {
  return {
    ...c,
    descricao: c.descricao ?? "",
    dataCompetencia: soData(c.dataCompetencia),
    dataInicioApuracao: soData(c.dataInicioApuracao),
    dataFimApuracao: soData(c.dataFimApuracao),
  };
}

function paraCampanha(c: CampanhaApi): CampanhaDinamica {
  return { ...paraResumo(c), scriptResultado: c.scriptResultado ?? "", scriptDetalhado: c.scriptDetalhado ?? "" };
}

/** Campanhas dinâmicas da competência (`competencia` = AAAA-MM). */
export async function listarCampanhasDinamicas(competencia: string, signal?: AbortSignal): Promise<CampanhaDinamicaResumo[]> {
  try {
    const { data } = await api.get<ResumoApi[]>(ROTA, { params: { competencia: `${competencia}-01` }, signal });
    return data.map(paraResumo);
  } catch (e) {
    throw erroDaApi(e, "Erro ao carregar as campanhas dinâmicas.");
  }
}

export async function buscarCampanhaDinamica(idCampanha: number): Promise<CampanhaDinamica> {
  try {
    const { data } = await api.get<CampanhaApi>(`${ROTA}/${idCampanha}`);
    return paraCampanha(data);
  } catch (e) {
    throw erroDaApi(e, "Erro ao abrir os scripts da campanha.");
  }
}

/** Cria ou atualiza os scripts da campanha. */
export async function salvarScriptsDinamicos(idCampanha: number, input: SalvarScriptsDinamicosInput): Promise<CampanhaDinamica> {
  try {
    const { data } = await api.put<ResultadoApi>(`${ROTA}/${idCampanha}`, input);
    return paraCampanha(data.campanha!);
  } catch (e) {
    throw erroDaApi(e, "Erro ao salvar os scripts.");
  }
}

/** O que está gravado hoje para a campanha (o que a execução vai apagar). Usado na tela de confirmação. */
export async function buscarResultadoAtual(idCampanha: number): Promise<ResultadoAtualCampanha> {
  try {
    const { data } = await api.get<ResultadoAtualCampanha>(`${ROTA}/${idCampanha}/resultado-atual`);
    return data;
  } catch (e) {
    throw erroDaApi(e, "Erro ao consultar o resultado atual da campanha.");
  }
}

/**
 * Apaga o resultado da campanha (WHERE IDCampanhaTelevendas = idCampanha) e roda o script de resultado SALVO da campanha (a API não aceita texto da tela) e grava o resultado.
 * Pode levar minutos; se o script falhar nada é gravado.
 */
export async function executarCampanhaDinamica(idCampanha: number, usuario: string): Promise<ExecucaoCampanhaDinamica> {
  try {
    const { data } = await api.post<ResultadoApi>(`${ROTA}/${idCampanha}/executar`, { usuario });
    return {
      campanha: paraCampanha(data.campanha!),
      linhasApagadas: data.linhasApagadas ?? 0,
      linhasGravadas: data.linhasGravadas ?? 0,
      premiacaoTotal: data.premiacaoTotal ?? 0,
      duracaoMs: data.duracaoMs ?? 0,
    };
  } catch (e) {
    throw erroDaApi(e, "Erro ao executar a campanha.");
  }
}

/** Roda o script detalhado salvo (só leitura: a API desfaz tudo no final) e devolve as linhas. */
export async function consultarDetalhado(idCampanha: number, signal?: AbortSignal): Promise<RetornoDetalhado> {
  try {
    const { data } = await api.post<RetornoDetalhado>(`${ROTA}/${idCampanha}/detalhado`, null, { signal });
    return data;
  } catch (e) {
    throw erroDaApi(e, "Erro ao rodar o script detalhado.");
  }
}

/** Apaga só os scripts; a campanha e o resultado já gravado ficam como estão. */
export async function excluirScriptsDinamicos(idCampanha: number): Promise<void> {
  try {
    await api.delete(`${ROTA}/${idCampanha}`);
  } catch (e) {
    throw erroDaApi(e, "Erro ao excluir os scripts.");
  }
}

/**
 * Script de faltantes da campanha (card "Falta para positivar" do web); "" quando não tem.
 * Fica numa rota à parte: se a coluna ainda não existir no banco, só isto falha, não a tela toda.
 */
export async function buscarScriptFaltantes(idCampanha: number): Promise<string> {
  try {
    const { data } = await api.get<{ idCampanha: number; script: string | null }>(`${ROTA}/${idCampanha}/script-faltantes`);
    return data.script ?? "";
  } catch (e) {
    throw erroDaApi(e, "Erro ao abrir o script de faltantes.");
  }
}

/** Grava o script de faltantes; vazio apaga. A campanha precisa já ter o script de resultado salvo. */
export async function salvarScriptFaltantes(idCampanha: number, script: string, usuario: string): Promise<void> {
  try {
    await api.put(`${ROTA}/${idCampanha}/script-faltantes`, { script, usuario });
  } catch (e) {
    throw erroDaApi(e, "Erro ao salvar o script de faltantes.");
  }
}
