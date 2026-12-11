/**
 * Mesmas regras que a API aplica (CampanhaTelevendasDinamicaService.ValidarScript). Na tela servem só de aviso
 * enquanto se digita; quem recusa de verdade é a API.
 */

const semComentarios = (script: string) => script.replace(/--[^\r\n]*|\/\*[\s\S]*?\*\//g, " ");

/**
 * IDs de campanha citados no script: filtro "IDCampanhaTelevendas = 1486", coluna do INSERT
 * "'1486' IDCampanhaTelevendas" e função de clientes "ufnCampanhaTelevendasCliente(1486)".
 */
export function idsCitados(script: string): number[] {
  const texto = semComentarios(script);
  const ids = new Set<number>();
  for (const m of texto.matchAll(/\bIDCampanhaTelevendas\]?\s*=\s*'?(\d+)\b/gi)) ids.add(Number(m[1]));
  for (const m of texto.matchAll(/\b(\d+)'?\s+(?:AS\s+)?\[?IDCampanhaTelevendas\b/gi)) ids.add(Number(m[1]));
  for (const m of texto.matchAll(/\bufnCampanhaTelevendas\w*\s*\(\s*'?(\d+)/gi)) ids.add(Number(m[1]));
  return [...ids].sort((a, b) => a - b);
}

/** ID da campanha que o script cita, se ele citar exatamente uma; senão null. */
export function idUnicoCitado(script: string): number | null {
  const ids = idsCitados(script);
  return ids.length === 1 ? ids[0] : null;
}

/** "GO" numa linha sozinha é separador do SSMS e quebra o script na API. */
export const temSeparadorGo = (script: string) => /^\s*GO\s*(?:\d+\s*)?$/im.test(script);

/** O DELETE que a API roda antes do script (o mesmo texto que aparece na confirmação). */
export const comandoExclusao = (idCampanha: number) =>
  `DELETE FROM GS300GP.dbo.tblCampanhaTelevendasResultado WHERE IDCampanhaTelevendas = ${idCampanha}`;

/**
 * Problema com o script, ou null se estiver ok.
 * @param ehResultado script de resultado: precisa do INSERT em tblCampanhaTelevendasResultado e citar a campanha.
 */
export function problemaIds(script: string, idCampanha: number, ehResultado: boolean): string | null {
  if (!script.trim()) return null;
  if (temSeparadorGo(script)) return "Tem a palavra GO numa linha sozinha (separador do SSMS). Tire os GO.";

  const texto = semComentarios(script);
  const proibido = texto.match(/\b(TRUNCATE|DROP|ALTER)\b/i);
  if (proibido) return `Tem ${proibido[1].toUpperCase()}, que não é permitido.`;

  const outros = idsCitados(script).filter((id) => id !== idCampanha);
  if (outros.length > 0) return `Cita outra campanha (${outros.join(", ")}); esta é a ${idCampanha}.`;

  const deletes = texto.match(/\bDELETE\b/gi)?.length ?? 0;
  const deletesDaCampanha =
    texto.match(
      new RegExp(
        String.raw`\bDELETE\s+(?:FROM\s+)?(?:\[?\w+\]?\.){0,2}\[?tblCampanhaTelevendasResultado\]?\s+WHERE\s+\[?IDCampanhaTelevendas\]?\s*=\s*'?${idCampanha}'?(?!\d)\s*(?:;|$|\r|\n)`,
        "gim"
      )
    )?.length ?? 0;
  if (deletes > deletesDaCampanha)
    return `Tem um DELETE que não é o do resultado da campanha ${idCampanha}. Tire o DELETE: a API já apaga o resultado da campanha (com o WHERE dela) antes de rodar.`;

  if (ehResultado) {
    if (!/\bINSERT\s+INTO\s+(?:\[?\w+\]?\.){0,2}\[?tblCampanhaTelevendasResultado\]?(?=[\s(])/i.test(texto))
      return "Precisa ter o INSERT INTO tblCampanhaTelevendasResultado.";
    if (!idsCitados(script).includes(idCampanha))
      return `Precisa citar a campanha ${idCampanha} (ex.: '${idCampanha}' IDCampanhaTelevendas no SELECT do INSERT).`;
  }
  return null;
}

/**
 * Problema com o script de faltantes (só consulta, recebe @IDPessoaTelevendas da API), ou null se estiver ok.
 * Mesmas regras de CampanhaTelevendasDinamicaService.ValidarScriptFaltantes.
 */
export function problemaFaltantes(script: string, idCampanha: number): string | null {
  if (!script.trim()) return null;
  const comum = problemaIds(script, idCampanha, false);
  if (comum) return comum;

  const texto = semComentarios(script);
  if (/\bINSERT\s+INTO\s+(?:\[?\w+\]?\.){0,2}\[?tblCampanhaTelevendasResultado\]?(?=[\s(])/i.test(texto))
    return "O script de faltantes só consulta: tire o INSERT INTO tblCampanhaTelevendasResultado.";
  if (/\bDECLARE\s+@IDPessoaTelevendas\b/i.test(texto))
    return "Não declare @IDPessoaTelevendas: a API passa esse parâmetro. Deixe o DECLARE comentado.";
  if (!/@IDPessoaTelevendas\b/i.test(texto)) return "Precisa usar o parâmetro @IDPessoaTelevendas (a pessoa do televendas).";
  return null;
}
