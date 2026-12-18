/**
 * Leitura do relatório mensal de campanhas (ex.: Campanha_SOL_Grana.xlsb) para conferir uma campanha com o sistema.
 * O relatório tem:
 * - uma aba "BASE DATA e PREMIOS" com o período do mês e os dias úteis já realizados (dá a data de corte);
 * - uma aba "DETALHADO <campanha>" por campanha, com a tabela por vendedor (IDVEND, VENDEDOR, REALIZADO);
 * - abas de resumo SUPERVISOR e GERENTE, com uma coluna "REALIZADO <campanha>" por campanha.
 * Funções puras: nada aqui depende de tela, e a planilha não sai do computador.
 */
import * as XLSX from "xlsx";
import { LinhaBase, normalizarNome, paraId, paraNumero } from "./conferenciaCampanha";

/**
 * Abre a planilha. Alguns .xlsb trazem uma parte de metadados (xl/metadata.bin) que a biblioteca não reconhece
 * ("Unexpected record"); nesse caso a referência a ela sai do índice do arquivo e a leitura é refeita.
 */
export function lerPlanilhaRelatorio(buffer: ArrayBuffer): XLSX.WorkBook {
  try {
    return XLSX.read(buffer, { type: "array" });
  } catch (erroOriginal) {
    const zip = XLSX.CFB.read(new Uint8Array(buffer), { type: "array" });
    const tipos = XLSX.CFB.find(zip, "[Content_Types].xml");
    if (!tipos?.content) throw erroOriginal;

    const xml = new TextDecoder().decode(tipos.content as Uint8Array);
    const semMetadados = xml.replace(/<Override[^>]*PartName="\/xl\/metadata\.bin"[^>]*\/>/g, "");
    if (semMetadados === xml) throw erroOriginal;

    const conteudo = new TextEncoder().encode(semMetadados);
    tipos.content = conteudo;
    tipos.size = conteudo.length;
    const arquivo = XLSX.CFB.write(zip, { type: "array", fileType: "zip" }) as number[] | Uint8Array;
    return XLSX.read(arquivo instanceof Uint8Array ? arquivo : new Uint8Array(arquivo), { type: "array" });
  }
}

export function linhasDaAba(workbook: XLSX.WorkBook, aba: string): unknown[][] {
  const planilha = workbook.Sheets[aba];
  if (!planilha) return [];
  return XLSX.utils.sheet_to_json<unknown[]>(planilha, { header: 1, raw: true, defval: null });
}

const texto = (valor: unknown) => normalizarNome(String(valor ?? ""));

/** Data do Excel (número de série) ou texto dd/mm/aaaa em AAAA-MM-DD; outra coisa devolve null. */
export function paraDataIso(valor: unknown): string | null {
  if (typeof valor === "number" && Number.isFinite(valor)) {
    const data = XLSX.SSF.parse_date_code(valor);
    if (!data) return null;
    return `${data.y}-${String(data.m).padStart(2, "0")}-${String(data.d).padStart(2, "0")}`;
  }
  if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
    return `${valor.getFullYear()}-${String(valor.getMonth() + 1).padStart(2, "0")}-${String(valor.getDate()).padStart(2, "0")}`;
  }
  if (typeof valor === "string") {
    const m = valor.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return null;
}

export interface PeriodoRelatorio {
  /** AAAA-MM-DD */
  inicio: string;
  fim: string | null;
  diasUteis: number | null;
  diasRealizados: number;
  /** Último dia útil já contado no relatório (AAAA-MM-DD): a data final para rodar o script e comparar. */
  dataCorte: string;
}

/**
 * Período do mês na aba de datas ("BASE DATA e PREMIOS"): o primeiro bloco DATA INÍCIO / DATA FIM / DIA ÚTEIS /
 * TEMPO REALIZADO. A data de corte é o N-ésimo dia útil a partir do início (sem sábado, domingo e os feriados da aba).
 */
export function lerPeriodoRelatorio(workbook: XLSX.WorkBook): PeriodoRelatorio | null {
  const aba = workbook.SheetNames.find((n) => /\bBASE DATA\b/.test(texto(n)));
  if (!aba) return null;
  const linhas = linhasDaAba(workbook, aba);

  let inicio: string | null = null;
  let fim: string | null = null;
  let diasUteis: number | null = null;
  let diasRealizados: number | null = null;
  const feriados = new Set<string>();

  for (const linha of linhas) {
    for (let c = 0; c < (linha?.length ?? 0) - 1; c++) {
      const rotulo = texto(linha[c]);
      const valor = linha[c + 1];
      // o primeiro bloco é o do mês; os seguintes (trimestre) são ignorados
      if (rotulo === "DATA INICIO" && inicio === null) inicio = paraDataIso(valor);
      else if (rotulo === "DATA FIM" && fim === null) fim = paraDataIso(valor);
      else if (/^DIAS? UTEIS$/.test(rotulo) && diasUteis === null) diasUteis = paraNumero(valor);
      else if (rotulo === "TEMPO REALIZADO" && diasRealizados === null) diasRealizados = paraNumero(valor);
    }
  }

  // feriados: a coluna de datas ao lado da coluna "FERIADO"
  const cabecalho = linhas.findIndex((l) => (l ?? []).some((c) => texto(c) === "FERIADO"));
  if (cabecalho >= 0) {
    const coluna = linhas[cabecalho].findIndex((c) => texto(c) === "FERIADO") + 1;
    for (const linha of linhas.slice(cabecalho + 1)) {
      const data = paraDataIso(linha?.[coluna]);
      if (data) feriados.add(data);
    }
  }

  if (!inicio || diasRealizados === null) return null;

  const dataCorte = enesimoDiaUtil(inicio, Math.max(1, Math.round(diasRealizados)), feriados);
  return { inicio, fim, diasUteis, diasRealizados, dataCorte };
}

function enesimoDiaUtil(inicioIso: string, n: number, feriados: Set<string>): string {
  const [ano, mes, dia] = inicioIso.split("-").map(Number);
  const data = new Date(ano, mes - 1, dia);
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  let contados = 0;
  let ultimo = iso(data);
  for (let i = 0; i < 400 && contados < n; i++) {
    const semana = data.getDay();
    if (semana !== 0 && semana !== 6 && !feriados.has(iso(data))) {
      contados++;
      ultimo = iso(data);
    }
    data.setDate(data.getDate() + 1);
  }
  return ultimo;
}

const MESES: Record<string, number> = {
  JAN: 1, JANEIRO: 1, FEV: 2, FEVEREIRO: 2, MAR: 3, MARCO: 3, ABR: 4, ABRIL: 4, MAI: 5, MAIO: 5, JUN: 6, JUNHO: 6,
  JUL: 7, JULHO: 7, AGO: 8, AGOSTO: 8, SET: 9, SETEMBRO: 9, OUT: 10, OUTUBRO: 10, NOV: 11, NOVEMBRO: 11,
  DEZ: 12, DEZEMBRO: 12,
};

/**
 * Mês em que o período termina: "Out/Nov/Dez" -> 12, "Nov/Dez" -> 12, "26.10 - 31.12" -> 12, "DEZ'26" -> 12.
 * Texto longo (regra da campanha) ou sem mês reconhecível devolve null.
 */
export function mesFinalDoPeriodo(valor: unknown): number | null {
  if (typeof valor !== "string") return null;
  const bruto = valor.trim();
  if (!bruto || bruto.length > 40) return null;

  const intervalo = bruto.match(/(\d{1,2})[./](\d{1,2})\s*(?:-|a|até|ate)\s*(\d{1,2})[./](\d{1,2})/i);
  if (intervalo) {
    const mes = Number(intervalo[4]);
    return mes >= 1 && mes <= 12 ? mes : null;
  }

  const meses = normalizarNome(bruto)
    .split(" ")
    .map((t) => MESES[t])
    .filter((m): m is number => m !== undefined);
  return meses.length > 0 ? meses[meses.length - 1] : null;
}

export interface CampanhaRelatorio {
  /** Nome da aba DETALHADO da campanha. */
  aba: string;
  /** Nome da campanha (a aba sem o "DETALHADO"). */
  nome: string;
  /** Texto do período como veio no relatório (ex.: "Nov/Dez"). */
  periodo: string | null;
  mesFinal: number | null;
}

/** Uma campanha por aba DETALHADO, com o período lido nas primeiras linhas da aba. */
export function listarCampanhas(workbook: XLSX.WorkBook): CampanhaRelatorio[] {
  return workbook.SheetNames.filter((n) => /^DETALHADO\b/.test(texto(n))).map((aba) => {
    const nome = aba.replace(/^\s*DETALHADO\s*/i, "").trim() || aba;
    let periodo: string | null = null;
    let mesFinal: number | null = null;

    const linhas = linhasDaAba(workbook, aba).slice(0, 4);
    for (const linha of linhas) {
      for (const celula of linha ?? []) {
        const mes = mesFinalDoPeriodo(celula);
        if (mes !== null) {
          periodo = String(celula).trim();
          mesFinal = mes;
          break;
        }
      }
      if (mesFinal !== null) break;
    }

    return { aba, nome, periodo, mesFinal };
  });
}

/** Coluna de uma aba de resumo (SUPERVISOR, GERENTE) com o realizado de uma campanha. */
export interface ColunaResumo {
  coluna: number;
  rotulo: string;
}

export interface AbaResumo {
  aba: string;
  linhaCabecalho: number;
  colunaId: number;
  colunaNome: number;
  colunasRealizado: ColunaResumo[];
}

/**
 * Acha numa aba de resumo a linha de cabeçalho (a que tem colunas "REALIZADO ...") e as colunas de ID e nome.
 * papel: "SUPERVISOR" ou "GERENTE" (é o texto do cabeçalho da coluna de nome).
 */
export function lerAbaResumo(workbook: XLSX.WorkBook, papel: "SUPERVISOR" | "GERENTE"): AbaResumo | null {
  const aba = workbook.SheetNames.find((n) => texto(n) === papel);
  if (!aba) return null;
  const linhas = linhasDaAba(workbook, aba);

  for (let i = 0; i < Math.min(linhas.length, 10); i++) {
    const cabecalho = (linhas[i] ?? []).map(texto);
    const colunasRealizado = cabecalho
      .map((c, coluna) => ({ coluna, rotulo: String(linhas[i][coluna] ?? "").trim(), normal: c }))
      .filter((c) => /^REALIZADO /.test(c.normal))
      .map(({ coluna, rotulo }) => ({ coluna, rotulo }));
    if (colunasRealizado.length === 0) continue;

    const colunaId = cabecalho.findIndex((c) => c === "ID" || c === "IDPESSOA" || c === "ID PESSOA");
    const colunaNome = cabecalho.findIndex((c) => c === papel);
    return { aba, linhaCabecalho: i, colunaId, colunaNome, colunasRealizado };
  }
  return null;
}

/** Coluna "REALIZADO ..." que mais parece ser da campanha; -1 se nenhuma parece. */
export function sugerirColunaResumo(resumo: AbaResumo | null, nomeCampanha: string): number {
  if (!resumo) return -1;
  const alvo = normalizarNome(nomeCampanha);
  const palavrasAlvo = new Set(alvo.split(" "));

  let melhor = -1;
  let melhorNota = 0;
  for (const { coluna, rotulo } of resumo.colunasRealizado) {
    const nome = normalizarNome(rotulo).replace(/^REALIZADO /, "");
    let nota = 0;
    if (nome === alvo) nota = 3;
    else if (nome.includes(alvo) || alvo.includes(nome)) nota = 2;
    else {
      const palavras = nome.split(" ");
      const comuns = palavras.filter((p) => palavrasAlvo.has(p)).length;
      nota = comuns / Math.max(palavras.length, palavrasAlvo.size);
    }
    if (nota > melhorNota) {
      melhorNota = nota;
      melhor = coluna;
    }
  }
  return melhorNota >= 0.5 ? melhor : -1;
}

export interface BaseVendedores {
  linhas: LinhaBase[];
  /** Motivo quando a aba não tem a tabela por vendedor (IDVEND / REALIZADO). */
  erro: string | null;
}

/** Tabela por vendedor da aba DETALHADO: IDVEND, VENDEDOR e REALIZADO (a primeira coluna REALIZADO da aba). */
export function lerVendedoresDetalhado(workbook: XLSX.WorkBook, aba: string): BaseVendedores {
  const linhas = linhasDaAba(workbook, aba);

  for (let i = 0; i < Math.min(linhas.length, 10); i++) {
    const cabecalho = (linhas[i] ?? []).map(texto);
    const colunaId = cabecalho.findIndex((c) => /^ID ?VEND/.test(c));
    if (colunaId < 0) continue;

    const colunaNome = cabecalho.findIndex((c) => c === "VENDEDOR");
    const colunaValor = cabecalho.findIndex((c) => c === "REALIZADO");
    if (colunaValor < 0) return { linhas: [], erro: `A aba "${aba}" não tem a coluna REALIZADO.` };

    const base: LinhaBase[] = [];
    for (let r = i + 1; r < linhas.length; r++) {
      const linha = linhas[r] ?? [];
      const id = paraId(linha[colunaId]);
      if (id === null) continue;
      base.push({
        aba,
        papel: "vendedor",
        linhaNaPlanilha: r + 1,
        id,
        nome: colunaNome >= 0 ? String(linha[colunaNome] ?? "").trim() : "",
        valor: paraNumero(linha[colunaValor]) ?? 0,
        premio: null,
      });
    }
    return { linhas: base, erro: null };
  }

  return { linhas: [], erro: `A aba "${aba}" não tem a tabela por vendedor (coluna IDVEND).` };
}

/**
 * Linhas de supervisor ou gerente da aba de resumo, na coluna escolhida. idsIgnorados: quem já é conferido como
 * vendedor (ex.: Grandes Contas, que também aparecem no resumo de supervisores), para não contar duas vezes.
 */
export function lerLinhasResumo(
  workbook: XLSX.WorkBook,
  resumo: AbaResumo,
  coluna: number,
  papel: "supervisor" | "gerente",
  idsIgnorados: Set<number>
): LinhaBase[] {
  if (coluna < 0 || resumo.colunaId < 0) return [];
  const linhas = linhasDaAba(workbook, resumo.aba);
  const base: LinhaBase[] = [];

  for (let r = resumo.linhaCabecalho + 1; r < linhas.length; r++) {
    const linha = linhas[r] ?? [];
    const id = paraId(linha[resumo.colunaId]);
    if (id === null || idsIgnorados.has(id)) continue;
    base.push({
      aba: resumo.aba,
      papel,
      linhaNaPlanilha: r + 1,
      id,
      nome: resumo.colunaNome >= 0 ? String(linha[resumo.colunaNome] ?? "").trim() : "",
      valor: paraNumero(linha[coluna]) ?? 0,
      premio: null,
    });
  }
  return base;
}

/** IDs da aba DETALHADO que o sistema trata como vendedor (vendedor, grandes contas, interna, televendas). */
export function idsConferidosComoVendedor(vendedores: LinhaBase[], tipoNoSistema: Map<number, number>): Set<number> {
  const ids = new Set<number>();
  for (const linha of vendedores) {
    const tipo = linha.id === null ? undefined : tipoNoSistema.get(linha.id);
    if (linha.id !== null && tipo !== undefined && tipo >= 3) ids.add(linha.id);
  }
  return ids;
}

/** Troca a data final do script (DECLARE @DataFim DATE = '...') pela data de corte; null se o script não tem a linha. */
export function aplicarDataCorte(script: string, dataCorte: string): string | null {
  const padrao = /(DECLARE\s+@DataFim\s+DATE\s*=\s*)'[^']*'/i;
  if (!padrao.test(script)) return null;
  return script.replace(padrao, `$1'${dataCorte}'`);
}
