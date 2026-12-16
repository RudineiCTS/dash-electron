import axios from "axios";
import { api } from "./api";
import { CalculoComissaoResultado } from "../interfaces/CalculoComissao";
import { executarCalculoComissao } from "./calculoComissao";

/**
 * Base da conferência: o resultado já calculado do período (uspUsuCalculaComissaoVendas em modo consulta,
 * Televendas, todos os tipos de pessoa) — a mesma consulta da aba "Base" da planilha de cálculo do Televendas.
 */
export function consultarBaseConferencia(idPeriodoCompetencia: number): Promise<CalculoComissaoResultado> {
  return executarCalculoComissao({
    idPeriodoCompetencia,
    calcular: false,
    tipoComissao: 0,
    idPessoas: "",
    tipoPessoas: [],
  });
}

/** Campos da linha que a conferência pode alterar (colunas de tblComissaoVendasResultado). */
export type CampoEditavelBase = "valorPremio" | "valorApurado" | "valorMeta" | "realizado" | "logCalculo";

export interface AtualizarResultadoRequest {
  idPeriodoCompetencia: number;
  idComissaoVendasMeta: number;
  idPessoa: number;
  idComissaoVendasKpi: number;
  valorPremio?: number;
  valorApurado?: number;
  valorMeta?: number;
  realizado?: number;
  logCalculo?: string;
}

/** Grava os campos informados da linha em tblComissaoVendasResultado (PUT api/calculo-comissao/resultado). */
export async function atualizarResultado(request: AtualizarResultadoRequest): Promise<void> {
  try {
    await api.put("calculo-comissao/resultado", request);
  } catch (e) {
    if (axios.isAxiosError(e)) {
      if (e.response?.status === 404 || e.response?.status === 405)
        throw new Error("A API ainda não tem a rota de alteração (PUT calculo-comissao/resultado). Reinicie a API atualizada.");
      const dados = e.response?.data as { erro?: string; detalhes?: string[]; mensagemErro?: string } | undefined;
      if (dados?.erro) throw new Error([dados.erro, ...(dados.detalhes ?? [])].join(" "));
      if (dados?.mensagemErro) throw new Error(dados.mensagemErro);
      if (!e.response) throw new Error("Não foi possível falar com a API. Verifique a conexão e tente de novo.");
    }
    throw new Error("Erro ao gravar a alteração.");
  }
}
