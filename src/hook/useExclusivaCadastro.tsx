import { useCallback, useEffect, useState } from "react";
import { ExclusivaCadastro, ExclusivaCadastroRequest, ExclusivasLista } from "../interfaces/ExclusivaCadastro";
import {
  atualizarExclusiva,
  excluirExclusiva,
  incluirExclusiva,
  listarExclusivas,
} from "../services/exclusivaCadastro";

interface Opcoes {
  /** Primeiro dia da competência de referência (yyyy-MM-dd); define quem está em mínimo garantido. */
  referencia: string | null;
  idTipoPessoa: number | null;
}

/** Lista e mantém o cadastro de exclusivas do Televendas. */
export function useExclusivaCadastro({ referencia, idTipoPessoa }: Opcoes) {
  const [lista, setLista] = useState<ExclusivasLista | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [recarregar, setRecarregar] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setCarregando(true);
    setErro("");

    listarExclusivas({ idTipoPessoa, referencia }, controller.signal)
      .then((dados) => setLista(dados))
      .catch((e) => {
        if (controller.signal.aborted) return;
        setLista(null);
        setErro(e instanceof Error ? e.message : "Erro ao buscar as exclusivas.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setCarregando(false);
      });

    return () => controller.abort();
  }, [referencia, idTipoPessoa, recarregar]);

  const atualizar = useCallback(() => setRecarregar((n) => n + 1), []);

  /** Inclui (sem id) ou altera (com id). Lança erro com a mensagem da API; recarrega a lista ao salvar. */
  const salvar = useCallback(
    async (request: ExclusivaCadastroRequest, id?: number | null): Promise<ExclusivaCadastro> => {
      const salva = id ? await atualizarExclusiva(id, request) : await incluirExclusiva(request);
      atualizar();
      return salva;
    },
    [atualizar]
  );

  const excluir = useCallback(
    async (id: number) => {
      await excluirExclusiva(id);
      atualizar();
    },
    [atualizar]
  );

  return { lista, carregando, erro, atualizar, salvar, excluir };
}
