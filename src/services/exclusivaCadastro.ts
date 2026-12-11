import axios from "axios";
import { api } from "./api";
import {
  ExclusivaCadastro,
  ExclusivaCadastroRequest,
  ExclusivasLista,
  TelevendasPessoa,
} from "../interfaces/ExclusivaCadastro";

const ROTA = "exclusivas-cadastro";

/** Mensagem da API: 422 vem como { erro, detalhes }. */
function erroDaApi(e: unknown, padrao: string): Error {
  if (axios.isAxiosError(e)) {
    const dados = e.response?.data as { erro?: string; detalhes?: string[] } | undefined;
    if (dados?.erro) {
      const detalhes = dados.detalhes?.length ? ` ${dados.detalhes.join(" ")}` : "";
      return new Error(`${dados.erro}${detalhes}`);
    }
    if (!e.response) return new Error("Não foi possível falar com a API. Verifique a conexão e tente de novo.");
  }
  return new Error(padrao);
}

/** Exclusivas cadastradas, com a situação (mínimo garantido) na competência de `referencia` (yyyy-MM-dd). */
export async function listarExclusivas(
  params: { idTipoPessoa?: number | null; referencia?: string | null },
  signal?: AbortSignal
): Promise<ExclusivasLista> {
  try {
    const { data } = await api.get<ExclusivasLista>(ROTA, {
      params: { idTipoPessoa: params.idTipoPessoa ?? undefined, referencia: params.referencia ?? undefined },
      signal,
    });
    return data;
  } catch (e) {
    if (axios.isCancel(e)) throw e;
    throw erroDaApi(e, "Erro ao buscar as exclusivas.");
  }
}

/** Pessoas do Televendas (tblTelevendas) para escolher ao cadastrar; filtra por nome, código ou usuário. */
export async function listarTelevendas(
  params: { busca?: string; somenteAtivos?: boolean },
  signal?: AbortSignal
): Promise<TelevendasPessoa[]> {
  try {
    const { data } = await api.get<TelevendasPessoa[]>(`${ROTA}/televendas`, {
      params: { busca: params.busca || undefined, somenteAtivos: params.somenteAtivos ?? true },
      signal,
    });
    return data;
  } catch (e) {
    if (axios.isCancel(e)) throw e;
    throw erroDaApi(e, "Erro ao buscar as pessoas do Televendas.");
  }
}

/** Nome da pessoa para conferir o código digitado; null se não existir. */
export async function buscarNomePessoa(idPessoa: number): Promise<string | null> {
  try {
    const { data } = await api.get<{ nome: string }>(`${ROTA}/pessoa/${idPessoa}`);
    return data.nome;
  } catch (e) {
    if (axios.isAxiosError(e) && e.response?.status === 404) return null;
    throw erroDaApi(e, "Erro ao buscar a pessoa.");
  }
}

export async function incluirExclusiva(request: ExclusivaCadastroRequest): Promise<ExclusivaCadastro> {
  try {
    const { data } = await api.post<ExclusivaCadastro>(ROTA, request);
    return data;
  } catch (e) {
    throw erroDaApi(e, "Erro ao salvar a exclusiva.");
  }
}

export async function atualizarExclusiva(id: number, request: ExclusivaCadastroRequest): Promise<ExclusivaCadastro> {
  try {
    const { data } = await api.put<ExclusivaCadastro>(`${ROTA}/${id}`, request);
    return data;
  } catch (e) {
    throw erroDaApi(e, "Erro ao salvar a exclusiva.");
  }
}

export async function excluirExclusiva(id: number): Promise<void> {
  try {
    await api.delete(`${ROTA}/${id}`);
  } catch (e) {
    throw erroDaApi(e, "Erro ao excluir a exclusiva.");
  }
}
