/**
 * Tema dark com a paleta do Claude Code (desktop dark).
 *
 * O app usa muitas cores fixas do Tailwind (bg-white, bg-gray-50, text-gray-700,
 * bg-red-50...). Em vez de reescrever centenas de componentes, este arquivo faz
 * cada uma dessas classes ler uma variável CSS. No tema claro a variável não
 * existe e vale o fallback (a cor original do Tailwind, nada muda). No tema
 * escuro o arquivo src/theme-claude-dark.css (gerado por
 * `node theme/build-dark-css.js`) define as variáveis com a paleta do Claude.
 */
const twColors = require('tailwindcss/colors')

// ── Paleta Claude Code dark ─────────────────────────────────────────────
const claude = {
  page: '#262624', // fundo da página
  sidebar: '#1f1e1d', // barra lateral / title bar
  card: '#30302e', // cards, painéis, modais (bg-white)
  hover: '#3a3936',
  border: '#3e3d39',
  text: '#faf9f5',
  text2: '#c2c0b6',
  muted: '#9c9a92',
  faint: '#73726c',
  clay: '#d97757', // laranja Claude (destaque / marca)
  clayHover: '#c6613f',
  clayLight: '#e8a48c',
  success: '#4eba65',
  error: '#ff6b80',
  warning: '#ffc107',
  info: '#b1b9f9',
}

const SHADES = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950']
const NEUTRALS = ['gray', 'slate', 'zinc', 'neutral', 'stone']
const TINTS = [
  'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal',
  'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'pink', 'rose',
]
const UTILS = ['bg', 'text', 'border']

const channels = (hex) => {
  const h = hex.replace('#', '')
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(' ')
}
const varName = (util, family, shade) => `--tc-${util}-${family}${shade ? `-${shade}` : ''}`
const themed = (util, family, shade, lightHex) =>
  `rgb(var(${varName(util, family, shade)}, ${channels(lightHex)}) / <alpha-value>)`

/** Objeto { gray: {50: 'rgb(var(--tc-bg-gray-50, ...))', ...}, white: ... } por utilitário. */
function tailwindColorsFor(util) {
  const out = {}
  for (const family of [...NEUTRALS, ...TINTS]) {
    out[family] = {}
    for (const s of SHADES) out[family][s] = themed(util, family, s, twColors[family][s])
  }
  if (util !== 'text') out.white = themed(util, 'white', '', '#ffffff')
  return out
}

// ── Valores do tema escuro ───────────────────────────────────────────────
const mix = (hexA, hexB, amountA) => {
  const a = channels(hexA).split(' ').map(Number)
  const b = channels(hexB).split(' ').map(Number)
  return '#' + a.map((v, i) => Math.round(v * amountA + b[i] * (1 - amountA)).toString(16).padStart(2, '0')).join('')
}

const neutralDark = {
  bg: {
    50: '#2b2a28', 100: '#353431', 200: '#3e3d39', 300: '#4a4944', 400: '#6b6962',
    500: '#858379', 600: '#5a5953', 700: '#3a3936', 800: '#2b2a28', 900: '#1a1918', 950: '#141413',
  },
  text: {
    50: '#faf9f5', 100: '#f0eee6', 200: '#e5e3da', 300: '#c2c0b6', 400: '#8a887f',
    500: '#9c9a92', 600: '#b0aea5', 700: '#c9c7bd', 800: '#e5e3da', 900: '#faf9f5', 950: '#faf9f5',
  },
  border: {
    50: '#2f2e2b', 100: '#353431', 200: '#3e3d39', 300: '#4a4944', 400: '#5c5b55',
    500: '#6b6962', 600: '#4a4944', 700: '#3e3d39', 800: '#353431', 900: '#2b2a28', 950: '#1f1e1d',
  },
}

function tintDark(family) {
  const c = twColors[family]
  const base = c['500']
  const bg = {
    50: mix(base, claude.card, 0.12),
    100: mix(base, claude.card, 0.18),
    200: mix(base, claude.card, 0.28),
    300: mix(base, claude.card, 0.4),
  }
  const text = { 500: c['400'], 600: c['400'], 700: c['300'], 800: c['200'], 900: c['200'], 950: c['100'] }
  const border = {
    50: mix(base, claude.card, 0.15),
    100: mix(base, claude.card, 0.2),
    200: mix(base, claude.card, 0.3),
    300: mix(base, claude.card, 0.45),
  }
  return { bg, text, border }
}

// A marca (índigo/laranja) vira o laranja Claude no escuro.
function brandDark(base) {
  const t = {
    bg: {
      50: mix(claude.clay, claude.card, 0.12), 100: mix(claude.clay, claude.card, 0.18),
      200: mix(claude.clay, claude.card, 0.28), 300: mix(claude.clay, claude.card, 0.4),
    },
    text: {},
    border: {
      50: mix(claude.clay, claude.card, 0.15), 100: mix(claude.clay, claude.card, 0.2),
      200: mix(claude.clay, claude.card, 0.3), 300: mix(claude.clay, claude.card, 0.45),
      400: claude.clay, 500: claude.clay,
    },
  }
  if (base === 'indigo') {
    Object.assign(t.bg, { 500: claude.clay, 600: claude.clay, 700: claude.clayHover, 800: claude.clayHover, 900: claude.clayHover, 950: claude.clay })
    Object.assign(t.text, { 400: claude.clay, 500: claude.clayLight, 600: claude.clayLight, 700: claude.clayLight, 800: claude.text, 900: claude.text, 950: claude.text })
    Object.assign(t.border, { 600: claude.clay, 700: claude.clay, 800: claude.clay, 900: claude.clay, 950: claude.clay })
  } else {
    Object.assign(t.bg, { 400: claude.clayLight, 500: claude.clay, 600: claude.clayHover, 700: claude.clayHover })
    Object.assign(t.text, { 400: claude.clayLight, 500: claude.clay, 600: claude.clay, 700: claude.clayLight, 800: claude.clayLight, 900: '#f0b9a5', 950: '#f0b9a5' })
    Object.assign(t.border, { 600: claude.clay, 700: claude.clayHover })
  }
  return t
}

/** Lista [nomeDaVariavel, hex] para o bloco :root[data-theme='dark']. */
function darkVariables() {
  const vars = []
  for (const family of NEUTRALS)
    for (const util of UTILS)
      for (const s of SHADES) vars.push([varName(util, family, s), neutralDark[util][s]])
  for (const family of TINTS) {
    const t = family === 'indigo' || family === 'orange' ? brandDark(family) : tintDark(family)
    for (const util of UTILS)
      for (const [s, hex] of Object.entries(t[util])) vars.push([varName(util, family, s), hex])
  }
  vars.push([varName('bg', 'white', ''), claude.card])
  vars.push([varName('border', 'white', ''), claude.border])
  return vars
}

module.exports = { claude, channels, tailwindColorsFor, darkVariables }
