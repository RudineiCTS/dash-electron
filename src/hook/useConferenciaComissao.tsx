import { useCallback, useEffect, useState } from "react";
import { CalculoComissaoLinha, CalculoComissaoResultado } from "../interfaces/CalculoComissao";
import { atualizarResultado, CampoEditavelBase, consultarBaseConferencia } from "../services/conferenciaComissao";

/** Chave de uma linha da Base: meta + pessoa + KPI. */
export function chaveLinhaBase(l: CalculoComissaoLinha): string {
  return `${l.idMeta ?? 0}-${l.idPessoa}-${l.idKpi ?? 0}`;
}

export function useConferenciaComissao(periodoId: number | null) {
  const [resultado, setResultado] = useState<CalculoComissaoResultado | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [token, setToken] = useState(0);

  useEffect(() => {
    if (periodoId == null) {
      setResultado(null);
      return;
    }
    let cancelado = false;
    setCarregando(true);
    setErro("");
    consultarBaseConferencia(periodoId)
      .then((r) => {
        if (cancelado) return;
        if (!r.sucesso) setErro(r.mensagemErro ?? "Erro ao consultar o resultado.");
        setResultado(r);
      })
      .catch((e) => !cancelado && setErro(e instanceof Error ? e.message : "Erro ao consultar o resultado."))
      .finally(() => !cancelado && setCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [periodoId, token]);

  const recarregar = useCallback(() => setToken((t) => t + 1), []);

  /** Grava um campo da linha no banco e, dando certo, atualiza a linha na tela (Base e Pagamento). */
  const alterarCampo = useCallback(
    async (linha: CalculoComissaoLinha, campo: CampoEditavelBase, valor: number | string) => {
      if (periodoId == null || linha.idMeta == null || linha.idKpi == null)
        throw new Error("Linha sem meta ou KPI: não dá para identificar o registro no banco.");
      await atualizarResultado({
        idPeriodoCompetencia: periodoId,
        idComissaoVendasMeta: linha.idMeta,
        idPessoa: linha.idPessoa,
        idComissaoVendasKpi: linha.idKpi,
        [campo]: valor,
      });
      const chave = chaveLinhaBase(linha);
      setResultado((atual) => {
        if (!atual) return atual;
        const linhas = atual.linhas.map((l) => (chaveLinhaBase(l) === chave ? { ...l, [campo]: valor } : l));
        const soma = (k: "valorPremio" | "valorApurado") => linhas.reduce((s, l) => s + (l[k] ?? 0), 0);
        return { ...atual, linhas, totalPremio: soma("valorPremio"), totalApurado: soma("valorApurado") };
      });
    },
    [periodoId]
  );

  return { resultado, carregando, erro, recarregar, alterarCampo };
}
