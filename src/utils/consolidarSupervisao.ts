import { LinhaResultadoCampanha } from "../interfaces/CampanhaFarmaResultado";

/**
 * Cálculo do resultado da supervisão a partir das linhas do retorno do script (uma por pessoa):
 *  - SUPERVISOR (2): soma o valor apurado dos vendedores (3) e do televendas (6) da equipe, ou seja, das linhas
 *    cujo IDSupervisor é ele (mesma regra da uspUsuCampanhaComercialVendas: tipos 2, 3 e 6, sem gerente, grandes
 *    contas e pessoa interna).
 *  - GERENTE (1): soma o valor apurado dos supervisores (já calculados) e das Grandes Contas (4) cujo IDGerente é ele.
 * Só o valor apurado é calculado; objetivo e prêmio ficam como vieram. Funções puras: nada aqui depende de tela.
 */

/** "somar" = valor que já está na linha + o calculado; "sobrescrever" = só o calculado. */
export type ModoConsolidacao = "somar" | "sobrescrever";

const GERENTE = 1;
const SUPERVISOR = 2;
const VENDEDOR = 3;
const GRANDES_CONTAS = 4;
const TELEVENDAS = 6;

/** Tipos que entram na soma do supervisor. */
const TIPOS_DA_EQUIPE = [VENDEDOR, TELEVENDAS];

const arredondar = (valor: number) => Math.round(valor * 100) / 100;

export interface PreviaConsolidacao {
  /** Supervisores que já têm valor apurado diferente de zero. */
  supervisoresComValor: LinhaResultadoCampanha[];
  gerentesComValor: LinhaResultadoCampanha[];
  totalSupervisores: number;
  totalGerentes: number;
  /** Há algo que o cálculo pode somar ou sobrescrever: é o caso de perguntar ao usuário. */
  temValorExistente: boolean;
}

/** O que já existe nas linhas de supervisor e de gerente, para avisar antes de calcular. */
export function previaConsolidacao(linhas: LinhaResultadoCampanha[]): PreviaConsolidacao {
  const comValor = (tipo: number) => linhas.filter((l) => l.tipoPessoa === tipo && arredondar(l.valorApurado) !== 0);
  const supervisoresComValor = comValor(SUPERVISOR);
  const gerentesComValor = comValor(GERENTE);
  const total = (lista: LinhaResultadoCampanha[]) => arredondar(lista.reduce((s, l) => s + l.valorApurado, 0));

  return {
    supervisoresComValor,
    gerentesComValor,
    totalSupervisores: total(supervisoresComValor),
    totalGerentes: total(gerentesComValor),
    temValorExistente: supervisoresComValor.length > 0 || gerentesComValor.length > 0,
  };
}

export interface ResultadoConsolidacao {
  linhas: LinhaResultadoCampanha[];
  supervisoresCalculados: number;
  gerentesCalculados: number;
  /** O que ficou de fora ou merece conferência (equipe sem linha de supervisor etc.). */
  avisos: string[];
}

function listar(nomes: string[], limite = 5): string {
  const mostrados = nomes.slice(0, limite).join(", ");
  return nomes.length > limite ? `${mostrados} e mais ${nomes.length - limite}` : mostrados;
}

/** Devolve cópias das linhas com o valor apurado de supervisores e gerentes calculado; as demais linhas não mudam. */
export function consolidarSupervisao(linhas: LinhaResultadoCampanha[], modo: ModoConsolidacao): ResultadoConsolidacao {
  const avisos: string[] = [];
  const novas = linhas.map((l) => ({ ...l }));

  // ── supervisores ──
  const supervisores = novas.filter((l) => l.tipoPessoa === SUPERVISOR);
  const idsSupervisores = new Set(supervisores.map((s) => s.idPessoa));

  const equipePorSupervisor = new Map<number, number>();
  const semSupervisor: LinhaResultadoCampanha[] = [];

  for (const l of novas) {
    if (!TIPOS_DA_EQUIPE.includes(l.tipoPessoa)) continue;
    if (idsSupervisores.has(l.idSupervisor)) {
      equipePorSupervisor.set(l.idSupervisor, (equipePorSupervisor.get(l.idSupervisor) ?? 0) + l.valorApurado);
    } else {
      semSupervisor.push(l);
    }
  }

  for (const s of supervisores) {
    const equipe = equipePorSupervisor.get(s.idPessoa) ?? 0;
    s.valorApurado = arredondar(modo === "somar" ? s.valorApurado + equipe : equipe);
  }

  if (semSupervisor.length > 0) {
    const valor = arredondar(semSupervisor.reduce((s, l) => s + l.valorApurado, 0));
    avisos.push(
      `${semSupervisor.length} ${semSupervisor.length === 1 ? "pessoa tem" : "pessoas têm"} supervisor sem linha de supervisor no retorno ` +
        `(valor de ${valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} não somado a ninguém): ` +
        `${listar(semSupervisor.map((l) => `${l.nomePessoa} (supervisor ${l.idSupervisor})`))}.`
    );
  }

  // ── gerentes: supervisores já calculados + grandes contas ──
  const gerentes = novas.filter((l) => l.tipoPessoa === GERENTE);
  const idsGerentes = new Set(gerentes.map((g) => g.idPessoa));

  const baseDoGerente = new Map<number, number>();
  const semGerente: LinhaResultadoCampanha[] = [];

  for (const l of novas) {
    if (l.tipoPessoa !== SUPERVISOR && l.tipoPessoa !== GRANDES_CONTAS) continue;
    if (idsGerentes.has(l.idGerente)) {
      baseDoGerente.set(l.idGerente, (baseDoGerente.get(l.idGerente) ?? 0) + l.valorApurado);
    } else if (l.valorApurado !== 0) {
      semGerente.push(l);
    }
  }

  for (const g of gerentes) {
    const base = baseDoGerente.get(g.idPessoa) ?? 0;
    g.valorApurado = arredondar(modo === "somar" ? g.valorApurado + base : base);
  }

  if (semGerente.length > 0) {
    avisos.push(
      `${semGerente.length} ${semGerente.length === 1 ? "supervisor ou grande conta tem" : "supervisores/grandes contas têm"} ` +
        `gerente sem linha de gerente no retorno (não somados): ${listar(semGerente.map((l) => `${l.nomePessoa} (gerente ${l.idGerente})`))}.`
    );
  }

  return { linhas: novas, supervisoresCalculados: supervisores.length, gerentesCalculados: gerentes.length, avisos };
}
