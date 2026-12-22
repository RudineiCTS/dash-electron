import { Eye, LogOut, Settings } from 'lucide-react'
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useUsuario } from '../auth/UsuarioContext'
import { LogoCompass } from '../components/LogoCompass'
import { ThemeButton } from '../components/ThemeButton'
import { MODO_DEMO_DISPONIVEL, alternarModoDemo, modoDemoAtivo } from '../lib/modoDemo'
import { ABAS } from './abas'

function classeAba(isActive: boolean, vertical: boolean) {
  const base = 'flex items-center rounded-lg text-sm font-medium transition-colors'
  const tamanho = vertical ? 'h-10 w-full px-3' : 'h-9 shrink-0 px-3'
  const cor = isActive
    ? 'bg-[#32307B] text-white'
    : 'text-github-text-muted hover:bg-github-bg-hover hover:text-github-text'
  return `${base} ${tamanho} ${cor}`
}

/**
 * Casca mobile first: header fixo no topo (respeita o notch via safe-area).
 * Navegação por abas: lateral (sidebar) a partir de md; em telas menores vira
 * uma faixa horizontal rolável logo abaixo do header.
 */
/** Só existe com VITE_MODO_DEMO=true (apresentações locais): liga/desliga o disfarce de nomes e telefones. */
function BotaoModoDemo() {
  if (!MODO_DEMO_DISPONIVEL) return null
  const ligado = modoDemoAtivo()
  return (
    <button
      type="button"
      onClick={alternarModoDemo}
      title={ligado ? 'Modo demo ligado: nomes e telefones são inventados. Clique para desligar.' : 'Modo demo desligado: aparecem os dados reais. Clique para ligar.'}
      className={`flex h-8 shrink-0 items-center rounded-md px-2.5 text-xs font-semibold ${ligado ? 'bg-[#EF9F27] text-black' : 'bg-white/15 text-white'}`}
    >
      Demo: {ligado ? 'ligado' : 'desligado'}
    </button>
  )
}

export function WebLayout() {
  const { abasPermitidas, primeiraAba, sessao, exigeLogin, sair, administrador, vendoComoPor, voltarDoVerComo } = useUsuario()
  const location = useLocation()
  /** Só as abas liberadas para o perfil de quem está logado. */
  const abas = ABAS.filter((a) => abasPermitidas.includes(a.to))

  // sem a simulação de desenvolvimento, nada aparece antes do login
  if (exigeLogin && !sessao) {
    return <Navigate to="/login" replace state={{ de: location.pathname }} />
  }

  return (
    <div className="min-h-dvh bg-github-bg text-github-text">
      {/* app-titlebar: no tema escuro usa a mesma superfície da title bar do Electron (src/index.css) */}
      <header className="app-titlebar sticky top-0 z-10 bg-[#32307B] pt-[env(safe-area-inset-top)] text-white shadow-sm">
        <div className="flex h-14 w-full items-center gap-2 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] sm:px-6">
          <Link to={primeiraAba} className="flex shrink-0 items-center gap-2">
            <span className="sm:hidden">
              <LogoCompass claro mostrarNome={false} />
            </span>
            <span className="hidden sm:inline">
              <LogoCompass claro />
            </span>
          </Link>

          {sessao && (
            <div className="ml-auto flex min-w-0 items-center gap-2">
              <BotaoModoDemo />
              <span className="hidden max-w-40 truncate text-sm sm:inline" title={sessao.usuario.nome}>
                {sessao.usuario.nome}
              </span>
              <button
                type="button"
                onClick={sair}
                aria-label="Sair"
                className="flex h-9 items-center gap-1.5 rounded-md px-2 text-sm text-white/90 hover:bg-white/10"
              >
                <LogOut size={16} aria-hidden />
                <span className="hidden sm:inline">Sair</span>
              </button>
            </div>
          )}
          {/* Configurações: só administrador. Só o ícone (o nome aparece como dica e para leitor de tela). */}
          {administrador && (
            <Link
              to="/configuracoes"
              aria-label="Configurações"
              title="Configurações"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 active:bg-white/10"
            >
              <Settings size={20} aria-hidden />
            </Link>
          )}
          <ThemeButton />
        </div>
      </header>

      <div className="flex w-full flex-col md:flex-row">
        {/* Mobile: faixa horizontal */}
        <nav
          aria-label="Seções"
          className="flex gap-1 overflow-x-auto border-b border-github-border px-4 py-2 md:hidden"
        >
          {abas.map((aba) => (
            <NavLink key={aba.to} to={aba.to} className={({ isActive }) => classeAba(isActive, false)}>
              {aba.label}
            </NavLink>
          ))}
        </nav>

        {/* Desktop: sidebar */}
        <nav
          aria-label="Seções"
          className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-52 shrink-0 flex-col gap-1 border-r border-github-border p-3 md:flex"
        >
          {abas.map((aba) => (
            <NavLink key={aba.to} to={aba.to} className={({ isActive }) => classeAba(isActive, true)}>
              {aba.label}
            </NavLink>
          ))}
        </nav>

        <main className="min-w-0 flex-1 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 sm:px-5 sm:pt-4">
          {sessao && vendoComoPor && (
            <div
              role="status"
              className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-[#EF9F27] bg-[#EF9F27]/15 px-4 py-2.5 text-sm"
            >
              <Eye size={16} aria-hidden className="shrink-0" />
              <span className="min-w-0 flex-1">
                Vendo como <strong>{sessao.usuario.nome}</strong> ({sessao.usuario.login}): as telas e os dados são os
                que essa pessoa enxerga.
              </span>
              <button
                type="button"
                onClick={voltarDoVerComo}
                className="h-8 shrink-0 rounded-md bg-[#EF9F27] px-3 text-xs font-semibold text-black hover:opacity-90"
              >
                Voltar para {vendoComoPor}
              </button>
            </div>
          )}
          {/* a key troca junto com a sessão: no "ver como" e na volta, as telas recarregam os dados do novo usuário */}
          <Outlet key={sessao?.token ?? 'sem-sessao'} />
        </main>
      </div>
    </div>
  )
}
