/* ==========================================================================================================
   CAMPANHA 1487 (HALEON) - O QUE FALTA PARA POSITIVAR, POR CLIENTE

   Mesma regra da apuração (ScriptResultado da 1487), mas em vez de contar CNPJs positivados por digitador,
   devolve, para UMA pessoa do televendas, os clientes dela que ainda podem positivar e quantas/quais marcas
   faltam (Advil, Corega, Eno, Sonrisal), avulso ou pelo combo 6887, líquido de devolução.

   Quem são "os clientes da pessoa" (sempre do painel da campanha, sem Grandes Contas):
     - os da CARTEIRA DELA (tblComissaoVendasClienteTelevendas, cenário @IDCenarioCarteira), com ou sem pedido;
     - os SEM CARTEIRA (de ninguém no cenário) que tiveram pedido do televendas DIGITADO POR ELA no trimestre.
     Cliente da carteira de outra pessoa não aparece.
     As marcas compradas contam com pedido de qualquer digitador (o mix é do CNPJ, como na apuração),
     mas quem leva o CNPJ é quem digitar o pedido que completar a 4ª marca, faturado em dezembro.

   Ficam de fora:
     - clientes que já têm as 4 marcas (já positivados, ou completaram antes de dezembro e não contam mais).

   Parâmetro: @IDPessoaTelevendas (a API passa via sp_executesql; para testar no SSMS, descomente o DECLARE).
   Sem DROP: a API recusa DROP/ALTER/TRUNCATE e roda numa transação desfeita, que já some com as #tmp.
   Para rodar de novo no SSMS, descomente as linhas "(só no SSMS)" — e comente de novo antes de salvar.

   Retorno (uma linha por cliente, mais perto de positivar primeiro):
     IDCliente, NomeCliente, QtdeMarcasExigidas, QtdeMarcasCompradas, QtdeMarcasFaltantes,
     MarcasCompradas, MarcasFaltantes, UltimaCompra

   Desempenho: filtra primeiro os clientes da pessoa (pedidos digitados por ela) e só então lê os pedidos,
   devoluções e combos desses clientes; as etapas intermediárias ficam em #tmp para não recalcular.
   ========================================================================================================== */

-- DECLARE @IDPessoaTelevendas INT = 124608 /* para testar no SSMS */

SET NOCOUNT ON

DECLARE @UsuarioDigitador VARCHAR(100) = (
    SELECT TOP 1 tblBasDig.UsuarioDigitador
    FROM GS300GP.dbo.tblCampanhaTelevendasBaseDigitadoras AS tblBasDig WITH (NOLOCK)
    WHERE tblBasDig.IDPessoaTelevendas = @IDPessoaTelevendas
)

-- (só no SSMS) IF OBJECT_ID('tempdb..#tmpCandidatos1487') IS NOT NULL DROP TABLE #tmpCandidatos1487
-- (só no SSMS) IF OBJECT_ID('tempdb..#tmpClientesPessoa1487') IS NOT NULL DROP TABLE #tmpClientesPessoa1487
-- (só no SSMS) IF OBJECT_ID('tempdb..#tmpPedidos1487') IS NOT NULL DROP TABLE #tmpPedidos1487
-- (só no SSMS) IF OBJECT_ID('tempdb..#tmpMarcaCliente1487') IS NOT NULL DROP TABLE #tmpMarcaCliente1487
-- (só no SSMS) IF OBJECT_ID('tempdb..#tmpClienteMarca1487') IS NOT NULL DROP TABLE #tmpClienteMarca1487

DECLARE @IDCenarioCarteira INT = 108 /* AJUSTAR: cenário da carteira do televendas (tblComissaoVendasClienteTelevendas) */

/* 1. candidatos: carteira DA PESSOA + clientes SEM CARTEIRA que tiveram pedido do televendas digitado por ela no trimestre
      (cliente da carteira de outra pessoa não aparece, mesmo que ela tenha digitado pedido para ele) */
SELECT
    tblCliTel.IDCliente
INTO #tmpCandidatos1487
FROM
    GS300GP.dbo.tblComissaoVendasClienteTelevendas AS tblCliTel WITH (NOLOCK)
WHERE
    tblCliTel.IDComissaoVendasCenario = @IDCenarioCarteira AND
    tblCliTel.IDPessoaTelevendas = @IDPessoaTelevendas

UNION

SELECT
    tblConVen.IDPessoaCliente AS IDCliente
FROM
    GS300BI.dbo.tblConsolidacaoVendas AS tblConVen WITH (NOLOCK)
WHERE
    tblConVen.DataFaturamento >= '2026-10-01' AND
    tblConVen.DataFaturamento < DATEADD(DAY, 1, '2026-12-31') AND
    tblConVen.IDOperacao = 4 AND
    tblConVen.IDDigitador = @UsuarioDigitador AND
    (
        tblConVen.IDOrigem = 1 /* TELEVENDAS */
        OR (tblConVen.IDOrigem = 2 AND tblConVen.IDOrigemTipo = 87)
    ) AND
    NOT EXISTS (
        SELECT 1
        FROM GS300GP.dbo.tblComissaoVendasClienteTelevendas AS tblCliTel WITH (NOLOCK)
        WHERE
            tblCliTel.IDComissaoVendasCenario = @IDCenarioCarteira AND
            tblCliTel.IDCliente = tblConVen.IDPessoaCliente
    )

/* 2. desses, só os do painel da campanha, sem Grandes Contas */
SELECT DISTINCT
    tmpCan.IDCliente
INTO #tmpClientesPessoa1487
FROM
    #tmpCandidatos1487 AS tmpCan
JOIN
    GS300GP.dbo.ufnCampanhaTelevendasCliente(1487) AS tblCli ON tblCli.IDCliente = tmpCan.IDCliente
JOIN
    GS300ERP.dbo.uvwClienteOutrasInformacoes AS tblComVenCliVen WITH (NOLOCK) ON tblComVenCliVen.IDCliente = tmpCan.IDCliente
WHERE
    ISNULL(tblComVenCliVen.IDGerenteAtual, 0) <> 159452 /* DANIEL CAMPOS PRESTE */

CREATE CLUSTERED INDEX IX_tmpClientesPessoa1487 ON #tmpClientesPessoa1487 (IDCliente)

/* 3. todos os pedidos do trimestre DESSES clientes, de qualquer digitador (o mix é do CNPJ) */
SELECT
    tblConVen.IDPedido,
    tblConVen.IDPessoaCliente,
    MIN(tblConVen.DataFaturamento) AS DataFaturamento
INTO #tmpPedidos1487
FROM
    GS300BI.dbo.tblConsolidacaoVendas AS tblConVen WITH (NOLOCK)
JOIN
    #tmpClientesPessoa1487 AS tmpCli ON tmpCli.IDCliente = tblConVen.IDPessoaCliente
WHERE
    tblConVen.DataFaturamento >= '2026-10-01' AND
    tblConVen.DataFaturamento < DATEADD(DAY, 1, '2026-12-31') AND
    tblConVen.IDOperacao = 4 AND
    (
        tblConVen.IDOrigem = 1 /* TELEVENDAS */
        OR (tblConVen.IDOrigem = 2 AND tblConVen.IDOrigemTipo = 87)
    )
GROUP BY
    tblConVen.IDPedido,
    tblConVen.IDPessoaCliente

CREATE CLUSTERED INDEX IX_tmpPedidos1487 ON #tmpPedidos1487 (IDPedido)

/* 4. marcas que cada cliente já tem no trimestre, líquido de devolução (avulso ou combo) */
;WITH cteProdutoMarca AS (
    /* AJUSTAR: mesma lista de SKUs do ScriptResultado (manter as duas em sincronia) */
    SELECT IDProduto, Marca
    FROM (VALUES
        (91067, 'ADVIL'),
        (22613, 'COREGA'),
        (2420,  'ENO'),
        (93857, 'SONRISAL')
    ) AS m (IDProduto, Marca)
),
tblDevolucao AS (
    SELECT
        tblDevVenItem.IDProduto,
        tblTitPed.IDPedido,
        SUM(tblDevVenItem.ValorTotal) AS ValorDevolvido,
        SUM(tblDevVenItem.Quantidade) AS QuantidadeDevolvida
    FROM
        GS300ERP.dbo.tblDevolucaoVenda AS tblDevVen WITH (NOLOCK)
    JOIN
        GS300ERP.dbo.tblDevolucaoVendaItem AS tblDevVenItem WITH (NOLOCK) ON tblDevVenItem.IDDevolucaoVenda = tblDevVen.IDDevolucaoVenda
    JOIN
        GS300ERP.dbo.tblDevolucaoVendaTitulo AS tblDevVenTit WITH (NOLOCK) ON tblDevVenTit.IDDevolucaoVenda = tblDevVen.IDDevolucaoVenda
    JOIN
        GS300ERP.dbo.tblTituloPedido AS tblTitPed WITH (NOLOCK) ON tblTitPed.IDTitulo = tblDevVenTit.IDTitulo
    JOIN
        #tmpPedidos1487 AS tmpPed ON tmpPed.IDPedido = tblTitPed.IDPedido
    JOIN
        cteProdutoMarca AS ctePM ON ctePM.IDProduto = tblDevVenItem.IDProduto
    WHERE
        tblDevVen.IDSituacao = 7 /*FINALIZADA*/
    GROUP BY
        tblDevVenItem.IDProduto,
        tblTitPed.IDPedido
),
tblVendasPedido AS (
    /* venda avulsa dos produtos das 4 marcas */
    SELECT
        tblConVen.IDPedido,
        tblConVen.IDProduto,
        SUM(tblConVen.Total) AS ValorVendido
    FROM
        GS300BI.dbo.tblConsolidacaoVendas AS tblConVen WITH (NOLOCK)
    JOIN
        #tmpPedidos1487 AS tmpPed ON tmpPed.IDPedido = tblConVen.IDPedido
    JOIN
        cteProdutoMarca AS ctePM ON ctePM.IDProduto = tblConVen.IDProduto
    WHERE
        tblConVen.DataFaturamento >= '2026-10-01' AND
        tblConVen.DataFaturamento < DATEADD(DAY, 1, '2026-12-31') AND
        tblConVen.IDOperacao = 4
    GROUP BY
        tblConVen.IDPedido,
        tblConVen.IDProduto
),
tblPedidoCombo AS (
    /* venda por combo: abre o combo nos itens da tblPromocaoComboFixo */
    SELECT
        tblPrePedPed.IDPedido,
        tblPromComFix.IDProduto,
        SUM(tblPrePedPromCom.Quantidade * tblPromComFix.Quantidade) AS QtdeVendida  /* AJUSTAR: coluna de qtde de combos */
    FROM
        GS300ERP.dbo.tblPrePedidoPromocaoCombo AS tblPrePedPromCom WITH (NOLOCK)
    JOIN
        GS300ERP.dbo.tblPrePedidoPedido AS tblPrePedPed WITH (NOLOCK) ON tblPrePedPed.IDPrePedido = tblPrePedPromCom.IDPrePedido
    JOIN
        #tmpPedidos1487 AS tmpPed ON tmpPed.IDPedido = tblPrePedPed.IDPedido
    JOIN
        GS300ERP.dbo.tblPedido AS tblPed WITH (NOLOCK) ON tblPed.IDPedido = tblPrePedPed.IDPedido
    JOIN
        GS300ERP.dbo.tblPromocaoComboFixo AS tblPromComFix WITH (NOLOCK) ON tblPromComFix.IDPromocaoCombo = tblPrePedPromCom.IDPromocaoCombo
    WHERE
        tblPrePedPromCom.IDPromocaoCombo IN (6887) AND
        tblPed.IDSituacao = 5 /*FATURADO*/
    GROUP BY
        tblPrePedPed.IDPedido,
        tblPromComFix.IDProduto
),
tblPedidoMarca AS (
    /* venda avulsa: pedido x marca com saldo líquido > 0 */
    SELECT
        h.IDPedido,
        h.IDPessoaCliente,
        h.DataFaturamento,
        ctePM.Marca
    FROM
        tblVendasPedido AS v
    JOIN
        #tmpPedidos1487 AS h ON h.IDPedido = v.IDPedido
    JOIN
        cteProdutoMarca AS ctePM ON ctePM.IDProduto = v.IDProduto
    LEFT JOIN
        tblDevolucao AS d ON d.IDPedido = v.IDPedido AND d.IDProduto = v.IDProduto
    GROUP BY
        h.IDPedido,
        h.IDPessoaCliente,
        h.DataFaturamento,
        ctePM.Marca
    HAVING
        SUM(v.ValorVendido - ISNULL(d.ValorDevolvido, 0)) > 0

    UNION ALL

    /* combo */
    SELECT
        h.IDPedido,
        h.IDPessoaCliente,
        h.DataFaturamento,
        ctePM.Marca
    FROM
        tblPedidoCombo AS c
    JOIN
        #tmpPedidos1487 AS h ON h.IDPedido = c.IDPedido
    JOIN
        cteProdutoMarca AS ctePM ON ctePM.IDProduto = c.IDProduto
    LEFT JOIN
        tblDevolucao AS d ON d.IDPedido = c.IDPedido AND d.IDProduto = c.IDProduto
    GROUP BY
        h.IDPedido,
        h.IDPessoaCliente,
        h.DataFaturamento,
        ctePM.Marca
    HAVING
        SUM(c.QtdeVendida - ISNULL(d.QuantidadeDevolvida, 0)) > 0
)
SELECT
    IDPessoaCliente AS IDCliente,
    Marca,
    MAX(DataFaturamento) AS UltimaCompra
INTO #tmpMarcaCliente1487
FROM
    tblPedidoMarca
GROUP BY
    IDPessoaCliente,
    Marca

/* 5. cliente x marca exigida: Comprou = 1 se já tem (gravado, para as listas de marcas não recalcularem tudo) */
SELECT
    tmpCli.IDCliente,
    m.Marca,
    CASE WHEN tmpMC.Marca IS NULL THEN 0 ELSE 1 END AS Comprou,
    tmpMC.UltimaCompra
INTO #tmpClienteMarca1487
FROM
    #tmpClientesPessoa1487 AS tmpCli
CROSS JOIN
    (VALUES ('ADVIL'), ('COREGA'), ('ENO'), ('SONRISAL')) AS m (Marca) /* AJUSTAR: as mesmas marcas da lista de SKUs */
LEFT JOIN
    #tmpMarcaCliente1487 AS tmpMC ON tmpMC.IDCliente = tmpCli.IDCliente AND tmpMC.Marca = m.Marca

/* 6. uma linha por cliente que ainda pode positivar */
;WITH cteResumo AS (
    SELECT
        IDCliente,
        COUNT(*) AS QtdeMarcasExigidas,
        SUM(Comprou) AS QtdeMarcasCompradas,
        COUNT(*) - SUM(Comprou) AS QtdeMarcasFaltantes,
        MAX(UltimaCompra) AS UltimaCompra
    FROM
        #tmpClienteMarca1487
    GROUP BY
        IDCliente
)
SELECT
    cteRes.IDCliente,
    tblPes.Nome AS NomeCliente,
    cteRes.QtdeMarcasExigidas,
    cteRes.QtdeMarcasCompradas,
    cteRes.QtdeMarcasFaltantes,
    STUFF((
        SELECT ', ' + x.Marca FROM #tmpClienteMarca1487 AS x
        WHERE x.IDCliente = cteRes.IDCliente AND x.Comprou = 1
        ORDER BY x.Marca FOR XML PATH('')
    ), 1, 2, '') AS MarcasCompradas,
    STUFF((
        SELECT ', ' + x.Marca FROM #tmpClienteMarca1487 AS x
        WHERE x.IDCliente = cteRes.IDCliente AND x.Comprou = 0
        ORDER BY x.Marca FOR XML PATH('')
    ), 1, 2, '') AS MarcasFaltantes,
    cteRes.UltimaCompra
FROM
    cteResumo AS cteRes
LEFT JOIN
    GS300ERP.dbo.uvwPessoaFisicaJuridica AS tblPes WITH (NOLOCK) ON tblPes.IDPessoa = cteRes.IDCliente
WHERE
    cteRes.QtdeMarcasFaltantes > 0 /* já tem as 4: positivado ou fechou antes de dezembro */
ORDER BY
    cteRes.QtdeMarcasFaltantes,
    cteRes.UltimaCompra DESC,
    cteRes.IDCliente

-- (só no SSMS) DROP TABLE #tmpClienteMarca1487
-- (só no SSMS) DROP TABLE #tmpMarcaCliente1487
-- (só no SSMS) DROP TABLE #tmpPedidos1487
-- (só no SSMS) DROP TABLE #tmpClientesPessoa1487
-- (só no SSMS) DROP TABLE #tmpCandidatos1487


/* ==========================================================================================================
   ONDE GUARDAR (campanha dinâmica)

   Coluna ScriptFaltantes em tblCampanhaTelevendasScriptDinamico (o ALTER está no fim de
   2026-12-10_campanha-televendas-script-dinamico.sql; rode ANTES de publicar a API). A API roda o script com
   sp_executesql passando @IDPessoaTelevendas, em transação desfeita no final (só leitura, como o detalhado).

   Salvar o script (a campanha já precisa ter o ScriptResultado salvo):
     PUT api/campanha-televendas-dinamica/{idCampanha}/script-faltantes   { "script": "...", "usuario": "..." }
     GET api/campanha-televendas-dinamica/{idCampanha}/script-faltantes   (ver o que está salvo)
   A API recusa: DROP/ALTER/TRUNCATE, DELETE, INSERT no resultado, outra campanha citada, script sem
   @IDPessoaTelevendas e DECLARE @IDPessoaTelevendas sem comentário.

   Consulta usada pelo web (web/lib/campanhaFaltantes.ts):
     GET api/campanhas/{idCampanha}/faltantes?idPessoa={IDPessoaTelevendas}
       200 -> [{ idCliente, nomeCliente, qtdeMarcasExigidas, qtdeMarcasCompradas, qtdeMarcasFaltantes,
                 marcasCompradas, marcasFaltantes, ultimaCompra }]
       204 -> campanha sem ScriptFaltantes: o card não aparece.
     Usuário comum sempre vê a própria carteira (o idPessoa só vale para administrador/gestão).
     As colunas são lidas pelo nome; só IDCliente é obrigatória.
   ========================================================================================================== */
