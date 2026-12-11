/** Campanha de televendas dinâmica (tblCampanhaTelevendas.Dinamica = 1) na lista, sem o texto dos scripts. */
export interface CampanhaDinamicaResumo {
  idCampanha: number;
  descricao: string;
  /** AAAA-MM-DD */
  dataCompetencia: string | null;
  dataInicioApuracao: string | null;
  dataFimApuracao: string | null;
  /** false quando a campanha tem script salvo mas deixou de ser dinâmica. */
  dinamica: boolean;
  temScriptResultado: boolean;
  temScriptDetalhado: boolean;
  /** ISO 8601 */
  dataCadastro: string | null;
  usuarioCadastro: string | null;
  dataAlteracao: string | null;
  usuarioAlteracao: string | null;
  /** Última execução do script de resultado pelo app (ISO 8601). */
  dataUltimaExecucao: string | null;
  usuarioUltimaExecucao: string | null;
  sucessoUltimaExecucao: boolean | null;
  mensagemUltimaExecucao: string | null;
  duracaoUltimaExecucaoMs: number | null;
}

export interface CampanhaDinamica extends CampanhaDinamicaResumo {
  /** Apaga e regrava tblCampanhaTelevendasResultado da campanha (valor para o relatório). */
  scriptResultado: string;
  /** Devolve os pedidos considerados na apuração. */
  scriptDetalhado: string;
}

export type TipoScriptDinamico = "resultado" | "detalhado";

export interface SalvarScriptsDinamicosInput {
  scriptResultado: string;
  scriptDetalhado: string;
  usuario: string;
  /** true na inclusão: marca a campanha como dinâmica (tblCampanhaTelevendas.Dinamica = 1). */
  marcarDinamica: boolean;
}

export type ValorCelula = string | number | boolean | null;

/** Retorno do script detalhado: colunas livres (as do SELECT) e as linhas na mesma ordem. */
export interface RetornoDetalhado {
  colunas: string[];
  linhas: ValorCelula[][];
  /** true quando passou do limite e só as primeiras `limiteLinhas` vieram. */
  truncado: boolean;
  limiteLinhas: number;
  duracaoMs: number;
}

/** O que está gravado hoje em tblCampanhaTelevendasResultado e vai ser apagado ao executar. */
export interface ResultadoAtualCampanha {
  idCampanha: number;
  linhas: number;
  premiacaoTotal: number;
  ultimoCalculo: string | null;
  /** O DELETE exato que a API roda antes do script. */
  comandoExclusao: string;
}

/** O que ficou gravado em tblCampanhaTelevendasResultado depois de executar. */
export interface ExecucaoCampanhaDinamica {
  campanha: CampanhaDinamica;
  /** Linhas do resultado anterior que a API apagou (WHERE IDCampanhaTelevendas = campanha) antes de rodar. */
  linhasApagadas: number;
  linhasGravadas: number;
  premiacaoTotal: number;
  duracaoMs: number;
}
