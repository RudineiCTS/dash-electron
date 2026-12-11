/** Situação da exclusiva na competência de referência. */
export type ExclusivaSituacao =
  | "em-minimo-garantido"
  | "fora-do-minimo-garantido"
  | "nao-iniciada"
  | "encerrada";

export interface ExclusivaCadastro {
  id: number;
  idPessoa: number;
  nomePessoa: string | null;
  /** tblComissaoVendasTipoPessoa: o "código da exclusiva" (2, 10, ... 34). */
  idTipoPessoa: number;
  tipoPessoaNome: string;
  /** yyyy-MM-ddT00:00:00 */
  dataInicio: string;
  dataFim: string | null;
  mesesMinimoGarantido: number;
  /** Último dia do mínimo garantido. */
  garantidoAte: string;
  observacao: string | null;
  situacao: ExclusivaSituacao;
  /** Dias entre o fim da competência de referência e o fim do mínimo garantido (negativo = já acabou). */
  diasParaFimDoMinimo: number;
}

export interface ExclusivasLista {
  /** false = a tabela ainda não foi criada no banco. */
  tabelaExiste: boolean;
  referenciaInicio: string;
  referenciaFim: string;
  itens: ExclusivaCadastro[];
}

export interface ExclusivaCadastroRequest {
  idPessoa: number;
  idTipoPessoa: number;
  /** yyyy-MM-dd */
  dataInicio: string;
  /** yyyy-MM-dd */
  dataFim?: string | null;
  mesesMinimoGarantido?: number | null;
  observacao?: string | null;
}

/** Pessoa do Televendas (GS300ERP.dbo.tblTelevendas) para escolher ao cadastrar uma exclusiva. */
export interface TelevendasPessoa {
  idPessoa: number;
  idUsuario: string | null;
  ativo: boolean;
  dataContratacao: string | null;
  dataDemissao: string | null;
  nome: string | null;
}
