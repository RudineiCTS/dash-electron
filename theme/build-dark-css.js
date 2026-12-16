/**
 * Gera src/theme-claude-dark.css.
 *   node theme/build-dark-css.js
 *
 * 1. Variáveis --tc-* que trocam as cores do Tailwind (gray, white, red...) no tema escuro.
 * 2. Overrides das classes com hex fixo da marca (bg-[#32307B], text-[#dd8100]...),
 *    encontradas varrendo src/ e web/. Rode de novo ao usar um hex novo da lista HEX_MAP.
 */
const fs = require('fs')
const path = require('path')
const { claude, darkVariables } = require('./claude-dark')

const ROOT = path.join(__dirname, '..')
const OUT = path.join(ROOT, 'src', 'theme-claude-dark.css')

// hex (minúsculo) → cor no escuro, por utilitário
const HEX_MAP = {
  '32307b': { bg: claude.clay, text: claude.text, hoverText: claude.clay, border: claude.clay, ring: claude.clay },
  dd8100: { bg: claude.clay, text: claude.clayLight, border: claude.clay, ring: claude.clay },
  f5921e: { bg: claude.clay, text: claude.clayLight, border: claude.clay, ring: claude.clay },
  '1f2433': { text: claude.text },
  '2b2b3d': { text: claude.text },
  '1a2138': { text: claude.text },
  '5c5c74': { text: claude.text2 },
  '6b6b80': { text: claude.text2 },
  '8a8a9c': { text: claude.muted },
  '8a8a9a': { text: claude.muted },
  a8a8bb: { text: claude.muted },
  b3b3c4: { text: claude.muted },
  fafafc: { bg: claude.hover },
  ededf4: { bg: claude.hover },
  e4e4ee: { border: claude.border },
  '0d1117': { bg: claude.sidebar },
}

const PSEUDO = { hover: ':hover', focus: ':focus', 'focus-within': ':focus-within', active: ':active', 'focus-visible': ':focus-visible' }

function walk(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, acc)
    else if (/\.(tsx|ts|html)$/.test(e.name)) acc.push(p)
  }
  return acc
}

const escapeClass = (cls) => cls.replace(/([:\[\]#\/.%])/g, '\\$1')
const rgba = (hex, alpha) => {
  const h = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
  return alpha == null ? hex : `rgb(${r} ${g} ${b} / ${alpha})`
}

const classRe = /(?<![\w-])((?:[a-z-]+:)*)(bg|text|border|ring)-\[#([0-9a-fA-F]{6})\](?:\/(\d+))?/g
const found = new Set()
for (const file of [...walk(path.join(ROOT, 'src')), ...walk(path.join(ROOT, 'web'))]) {
  const src = fs.readFileSync(file, 'utf8')
  for (const m of src.matchAll(classRe)) if (HEX_MAP[m[3].toLowerCase()]) found.add(m[0])
}

const rules = []
for (const cls of [...found].sort()) {
  const m = new RegExp(classRe.source).exec(cls)
  const [, variantStr, util, hex, alpha] = m
  const variants = variantStr.split(':').filter(Boolean)
  const map = HEX_MAP[hex.toLowerCase()]
  const isHover = variants.some((v) => v.endsWith('hover'))
  const color = (util === 'text' && isHover && map.hoverText) || map[util]
  if (!color) continue

  let selector = `:root[data-theme='dark'] `
  let pseudo = ''
  for (const v of variants) {
    if (v.startsWith('group-')) selector += `.group${PSEUDO[v.slice(6)] || ''} `
    else if (PSEUDO[v]) pseudo += PSEUDO[v]
  }
  selector += `.${escapeClass(cls)}${pseudo}`
  const value = rgba(color, alpha ? Number(alpha) / 100 : null)
  const prop =
    util === 'bg' ? 'background-color' : util === 'text' ? 'color' : util === 'border' ? 'border-color' : '--tw-ring-color'
  rules.push(`${selector} { ${prop}: ${value}; }`)
}

const vars = darkVariables().map(([name, hex]) => {
  const h = hex.replace('#', '')
  return `  ${name}: ${[0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(' ')};`
})

const css = `/* GERADO por theme/build-dark-css.js — não edite à mão. Paleta Claude Code dark. */

:root[data-theme='dark'] {
${vars.join('\n')}
}

/* Classes com hex fixo da marca */
${rules.join('\n')}
`
fs.writeFileSync(OUT, css)
console.log(`ok: ${vars.length} variáveis, ${rules.length} overrides → ${path.relative(ROOT, OUT)}`)
