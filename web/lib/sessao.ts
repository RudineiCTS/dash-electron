import { api } from '@shared/services/api'

/** Quem está logado e o que enxerga (resposta de POST /api/auth/login e GET /api/auth/me). */
export interface UsuarioSessao {
  login: string
  nome: string
  idPessoaTelevendas: number | null
  administrador: boolean
  /** Perfil Supervisão: vê tudo (todas as pessoas) menos Usuários e Parâmetros; não precisa de pessoa do televendas. */
  supervisao: boolean
  /** Caminhos das telas liberadas (ex.: "/campaigns", "/fidelizacao"). */
  telas: string[]
}

export interface Sessao {
  token: string
  /** ISO 8601 (UTC). */
  expiraEm: string
  usuario: UsuarioSessao
  /** Só na sessão "ver como": nome do administrador que está vendo o sistema como este usuário. */
  verComoPor?: string | null
}

const CHAVE = 'compass-web:sessao'
/** Sessão do administrador guardada enquanto ele vê o sistema como outra pessoa (para voltar sem novo login). */
const CHAVE_ADMIN = 'compass-web:sessao-admin'

/** Evento disparado quando a API recusa o token (sessão expirada): o contexto limpa a sessão e volta ao login. */
export const EVENTO_SESSAO_EXPIRADA = 'compass:sessao-expirada'

/** Lê a sessão guardada nesta aba; descarta se já expirou. A senha nunca é guardada, só o token. */
export function lerSessao(): Sessao | null {
  return ler(CHAVE)
}

export function salvarSessao(sessao: Sessao | null) {
  salvar(CHAVE, sessao)
}

/** Sessão do administrador guardada durante o "ver como"; null se não há ou se já expirou. */
export function lerSessaoAdmin(): Sessao | null {
  return ler(CHAVE_ADMIN)
}

export function salvarSessaoAdmin(sessao: Sessao | null) {
  salvar(CHAVE_ADMIN, sessao)
}

function ler(chave: string): Sessao | null {
  try {
    const bruto = sessionStorage.getItem(chave)
    if (!bruto) return null
    const sessao = JSON.parse(bruto) as Sessao
    if (!sessao.token || new Date(sessao.expiraEm).getTime() <= Date.now()) {
      sessionStorage.removeItem(chave)
      return null
    }
    return sessao
  } catch {
    return null
  }
}

function salvar(chave: string, sessao: Sessao | null) {
  try {
    if (sessao) sessionStorage.setItem(chave, JSON.stringify(sessao))
    else sessionStorage.removeItem(chave)
  } catch {
    // sem sessionStorage (modo privado etc.): a sessão só vale até recarregar
  }
}

export function tokenAtual(): string | null {
  return lerSessao()?.token ?? null
}

/** Usuário e senha do Windows. A API confere no Active Directory; erros trazem `mensagem`. */
export async function entrar(login: string, senha: string): Promise<Sessao> {
  const response = await api.post<{ token: string; expiraEm: string; usuario: UsuarioSessao }>('auth/login', { login, senha })
  return response.data
}

/**
 * "Ver como" (só administrador): a API devolve uma sessão curta do usuário escolhido, com as telas dele e os dados
 * filtrados como se fosse ele. Precisa ser chamada com o token do administrador.
 */
export async function verComoNaApi(idUsuario: number): Promise<Sessao> {
  const response = await api.post<Sessao>(`auth/ver-como/${idUsuario}`)
  return response.data
}

/** Dados atuais do usuário do token (as telas refletem o cadastro de agora). */
export async function getMe(signal?: AbortSignal): Promise<UsuarioSessao> {
  const response = await api.get<UsuarioSessao>('auth/me', { signal })
  return response.data
}
