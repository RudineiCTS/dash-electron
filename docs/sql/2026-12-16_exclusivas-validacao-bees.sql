/* =====================================================================
   Exclusivas - validação TELEVENDAS x BEES
   =====================================================================
   Só leitura (SELECT e tabelas temporárias). Pode rodar antes ou depois
   de publicar a carga nova:
     - TELEVENDAS = o que já está na tblTelevendasExclusivaPositivacao
       com pré-pedido (IDPrePedido preenchido), ou seja, o valor de antes.
     - BEES = calculado aqui, direto da tblVendasBees, com as mesmas regras
       da carga (operador, fabricante/linha, lista de clientes do KPI,
       gatilho por pedido, líquido de devolução).

   Resultados:
     1) Resumo por indústria: televendas, BEES e total.
     2) Todos os pedidos BEES das operadoras exclusivas, com o motivo de
        entrar ou não.
     3) Conferência bruta: total BEES por operadora, sem regra nenhuma
        (igual à query de conferência da tblVendasBees).
   ===================================================================== */

SET NOCOUNT ON;

DECLARE @dataInicio DATE = '2026-12-01';
DECLARE @dataFim DATE = CAST(GETDATE() AS DATE);
DECLARE @gatilho INT = 100;
DECLARE @referencia DATE = DATEFROMPARTS(YEAR(@dataInicio), MONTH(@dataInicio), 1);

IF OBJECT_ID('tempdb..#tmpRegra') IS NOT NULL DROP TABLE #tmpRegra;
IF OBJECT_ID('tempdb..#tmpClienteKPI') IS NOT NULL DROP TABLE #tmpClienteKPI;
IF OBJECT_ID('tempdb..#tmpItemBees') IS NOT NULL DROP TABLE #tmpItemBees;
IF OBJECT_ID('tempdb..#tmpDevBees') IS NOT NULL DROP TABLE #tmpDevBees;
IF OBJECT_ID('tempdb..#tmpPedBees') IS NOT NULL DROP TABLE #tmpPedBees;
IF OBJECT_ID('tempdb..#tmpTelevendas') IS NOT NULL DROP TABLE #tmpTelevendas;

/* regras de cada indústria (as mesmas da uspUsuTelevendasClientePositivacaoExclusivas) */
CREATE TABLE #tmpRegra
(
	Industria NVARCHAR(100) NOT NULL,
	IDDigitador UNIQUEIDENTIFIER NOT NULL,
	IDPessoaFabricante INT NOT NULL,
	IDProdutoLinha INT NULL,
	FiltroCliente CHAR(3) NULL, /* IN = só clientes do KPI; OUT = fora dos clientes do KPI; NULL = sem filtro */
	CampoKPI VARCHAR(20) NULL,
	FiltroKPI NVARCHAR(100) NULL,
	IDFormulaKPI INT NULL
);

INSERT INTO #tmpRegra VALUES
	(N'NESTLE', 'a9ee01e5-0f5a-4ce9-bfe7-bbc6918799c0', 517, NULL, 'OUT', 'NomeKPI', N'%NESTLE%', 102),
	(N'NESTLE', '97bc1a8f-f326-42d8-bf80-c67fc892f23a', 517, NULL, 'OUT', 'NomeKPI', N'%NESTLE%', 102),
	(N'P&G HPC', 'deb8cba5-e2c5-466a-8764-d4d9861a54d4', 3143, 3, 'OUT', 'NomeKPI', N'%P&G%', 24),
	(N'J&J', 'fd554643-cdc8-463c-89b1-ffda4fe558e0', 494, NULL, NULL, NULL, NULL, NULL),
	(N'FLORA', '687f188e-f536-46d5-9b42-973b45b8bdec', 139243, NULL, NULL, NULL, NULL, NULL),
	(N'FLORA', '687f188e-f536-46d5-9b42-973b45b8bdec', 142625, NULL, NULL, NULL, NULL, NULL),
	(N'ONTEX', '14385abe-f37b-4f03-9427-064d5227dd5e', 668325, NULL, NULL, NULL, NULL, NULL),
	(N'WELLA', '307977cf-839b-431c-8b87-a9e6d1da8808', 144012, NULL, NULL, NULL, NULL, NULL),
	(N'POSITIVAÇÃO BOTICÁRIO EXCLUSIVO', '080e8b1a-bd2a-46f4-9239-58f45b7ec959', 144809, NULL, 'IN', 'DescricaoKPI', N'%POSITIVAÇÃO BOTICÁRIO EXCLUSIVO%', 24),
	(N'POSITIVAÇÃO BOTICÁRIO MALHA', '080e8b1a-bd2a-46f4-9239-58f45b7ec959', 144809, NULL, 'IN', 'DescricaoKPI', N'%POSITIVAÇÃO BOTICÁRIO MALHA%', 24),
	(N'POSITIVAÇÃO HALEON', 'e470bf9c-df40-43f8-9992-1ab490cc2f64', 28839, NULL, 'IN', 'DescricaoKPI', N'%POSITIVAÇÃO HALEON%', 24),
	(N'POSITIVAÇÃO RECKITT', '05bf83bb-922a-4b8a-a54e-e92dd984872d', 5953, NULL, 'IN', 'DescricaoKPI', N'%POSITIVAÇÃO RECKITT%', 24);

/* clientes da lista do KPI de cada indústria no mês */
CREATE TABLE #tmpClienteKPI (Industria NVARCHAR(100) NOT NULL, IDPessoaCliente INT NOT NULL, PRIMARY KEY (Industria, IDPessoaCliente));

INSERT INTO #tmpClienteKPI (Industria, IDPessoaCliente)
SELECT DISTINCT
	tmpReg.Industria,
	tblKpiCli.IDPessoaCliente
FROM
	(SELECT DISTINCT Industria, CampoKPI, FiltroKPI, IDFormulaKPI FROM #tmpRegra WHERE FiltroCliente IS NOT NULL) tmpReg
JOIN
	GS300GP.dbo.tblComissaoVendasKPI tblKpi (NOLOCK) ON tblKpi.IDComissaoVendasFormulaCalculo = tmpReg.IDFormulaKPI AND
		((tmpReg.CampoKPI = 'NomeKPI' AND tblKpi.NomeKPI LIKE tmpReg.FiltroKPI) OR
		 (tmpReg.CampoKPI = 'DescricaoKPI' AND tblKpi.DescricaoKPI LIKE tmpReg.FiltroKPI))
JOIN
	GS300GP.dbo.tblComissaoVendasPeriodoCompetencia tblPer (NOLOCK) ON tblPer.IDComissaoVendasCenario = tblKpi.IDComissaoVendasCenario AND
		tblPer.DataInicio >= @referencia AND tblPer.DataInicio < DATEADD(MONTH, 1, @referencia)
JOIN
	GS300GP.dbo.tblComissaoVendasKPICliente tblKpiCli (NOLOCK) ON tblKpiCli.IDComissaoVendasKPI = tblKpi.IDComissaoVendasKPI;

/* itens BEES das operadoras exclusivas, no fabricante da indústria (SEM o filtro de cliente, para mostrar o motivo) */
SELECT
	tmpReg.Industria,
	tmpReg.FiltroCliente,
	tblVenBees.IDDigitador,
	tblConVen.IDPessoaCliente,
	tblConVen.IDPedido,
	tblConVen.IDProduto,
	SUM(COALESCE(tblConVen.Total, 0.00)) AS Venda,
	MIN(tblConVen.DataFaturamento) AS DataFaturamento
INTO
	#tmpItemBees
FROM
	GS300BI.dbo.tblConsolidacaoVendas tblConVen (NOLOCK)
JOIN
	GS300GP.dbo.tblVendasBees tblVenBees (NOLOCK) ON tblVenBees.IDPedido = tblConVen.IDPedido AND tblVenBees.IDOperacao = tblConVen.IDOperacao
JOIN
	#tmpRegra tmpReg ON tmpReg.IDDigitador = tblVenBees.IDDigitador AND
		tmpReg.IDPessoaFabricante = tblConVen.IDPessoaFabricante AND
		(tmpReg.IDProdutoLinha IS NULL OR tmpReg.IDProdutoLinha = tblConVen.IDProdutoLinha)
WHERE
	tblConVen.DataFaturamento >= @dataInicio AND
	tblConVen.DataFaturamento < DATEADD(DAY, 1, @dataFim) AND
	tblConVen.IDOperacao = 4 /* VENDA */
GROUP BY
	tmpReg.Industria,
	tmpReg.FiltroCliente,
	tblVenBees.IDDigitador,
	tblConVen.IDPessoaCliente,
	tblConVen.IDPedido,
	tblConVen.IDProduto;

/* devoluções dos pedidos BEES (faturada ou finalizada) */
SELECT
	tblTitPed.IDPedido,
	tblDevVenIte.IDProduto,
	SUM(tblDevVenIte.ValorTotal) AS ValorDevolucao
INTO
	#tmpDevBees
FROM
	GS300ERP.dbo.tblDevolucaoVenda tblDevVen (NOLOCK)
JOIN
	GS300ERP.dbo.tblDevolucaoVendaItem tblDevVenIte (NOLOCK) ON tblDevVenIte.IDDevolucaoVenda = tblDevVen.IDDevolucaoVenda
JOIN
	GS300ERP.dbo.tblDevolucaoVendaTitulo tblDevVenTit (NOLOCK) ON tblDevVenTit.IDDevolucaoVenda = tblDevVen.IDDevolucaoVenda
JOIN
	GS300ERP.dbo.tblTituloPedido tblTitPed (NOLOCK) ON tblTitPed.IDTitulo = tblDevVenTit.IDTitulo
WHERE
	tblDevVen.IDSituacao IN (6, 7) AND
	tblTitPed.IDPedido IN (SELECT tmpIte.IDPedido FROM #tmpItemBees tmpIte)
GROUP BY
	tblTitPed.IDPedido,
	tblDevVenIte.IDProduto;

/* televendas: o que já está gravado (linhas com pré-pedido) */
SELECT
	tblExcPos.Industria,
	tblExcPos.IDPessoaCliente,
	tblExcPos.IDPrePedido,
	tblExcPos.TotalVenda,
	tblExcPos.PrimeiraVenda
INTO
	#tmpTelevendas
FROM
	GS300GP.dbo.tblTelevendasExclusivaPositivacao tblExcPos (NOLOCK)
WHERE
	tblExcPos.DataReferencia = @referencia AND
	tblExcPos.IDPrePedido IS NOT NULL;

/* um pedido BEES por linha, com o motivo */
SELECT
	tmpIte.Industria,
	tmpIte.IDDigitador,
	tmpIte.IDPessoaCliente,
	tmpIte.IDPedido,
	SUM(tmpIte.Venda) AS Venda,
	SUM(COALESCE(tmpDev.ValorDevolucao, 0.00)) AS Devolucao,
	SUM(tmpIte.Venda - COALESCE(tmpDev.ValorDevolucao, 0.00)) AS TotalVenda,
	MIN(tmpIte.DataFaturamento) AS DataFaturamento,
	CAST(CASE
		WHEN MAX(tmpIte.FiltroCliente) = 'IN' AND NOT EXISTS (SELECT 1 FROM #tmpClienteKPI k WHERE k.Industria = tmpIte.Industria AND k.IDPessoaCliente = tmpIte.IDPessoaCliente) THEN 0
		WHEN MAX(tmpIte.FiltroCliente) = 'OUT' AND EXISTS (SELECT 1 FROM #tmpClienteKPI k WHERE k.Industria = tmpIte.Industria AND k.IDPessoaCliente = tmpIte.IDPessoaCliente) THEN 0
		ELSE 1 END AS BIT) AS ClienteValido,
	CAST(CASE WHEN EXISTS (SELECT 1 FROM #tmpTelevendas t WHERE t.Industria = tmpIte.Industria AND t.IDPessoaCliente = tmpIte.IDPessoaCliente AND t.PrimeiraVenda = 1) THEN 1 ELSE 0 END AS BIT) AS JaPositivadoTelevendas,
	CAST(0 AS BIT) AS Positiva
INTO
	#tmpPedBees
FROM
	#tmpItemBees tmpIte
LEFT JOIN
	#tmpDevBees tmpDev ON tmpDev.IDPedido = tmpIte.IDPedido AND tmpDev.IDProduto = tmpIte.IDProduto
GROUP BY
	tmpIte.Industria,
	tmpIte.IDDigitador,
	tmpIte.IDPessoaCliente,
	tmpIte.IDPedido;

/* o primeiro pedido BEES válido do cliente positiva, se o televendas ainda não positivou */
;WITH Ordem AS
(
	SELECT
		Positiva,
		ROW_NUMBER() OVER (PARTITION BY Industria, IDPessoaCliente ORDER BY DataFaturamento, IDPedido) AS Posicao
	FROM
		#tmpPedBees
	WHERE
		ClienteValido = 1 AND TotalVenda >= @gatilho AND JaPositivadoTelevendas = 0
)
UPDATE Ordem SET Positiva = 1 WHERE Posicao = 1;

/* ---------------------------------------------------------------------
   1) RESUMO POR INDÚSTRIA
   --------------------------------------------------------------------- */
;WITH Tel AS
(
	SELECT
		Industria,
		COUNT(DISTINCT IDPrePedido) AS PedidosTelevendas,
		COUNT(DISTINCT CASE WHEN PrimeiraVenda = 1 THEN IDPessoaCliente END) AS PositivadosTelevendas,
		SUM(TotalVenda) AS ValorTelevendas
	FROM #tmpTelevendas
	GROUP BY Industria
),
Bees AS
(
	SELECT
		Industria,
		COUNT(*) AS PedidosBeesTodos,
		SUM(TotalVenda) AS ValorBeesTodos,
		SUM(CASE WHEN ClienteValido = 1 AND TotalVenda >= @gatilho THEN 1 ELSE 0 END) AS PedidosBeesEntram,
		SUM(CASE WHEN ClienteValido = 1 AND TotalVenda >= @gatilho THEN TotalVenda ELSE 0 END) AS ValorBeesEntra,
		SUM(CASE WHEN Positiva = 1 THEN 1 ELSE 0 END) AS PositivadosNovosBees
	FROM #tmpPedBees
	GROUP BY Industria
)
SELECT
	COALESCE(tel.Industria, bees.Industria) AS Industria,
	COALESCE(tel.PedidosTelevendas, 0) AS PedidosTelevendas,
	COALESCE(tel.PositivadosTelevendas, 0) AS PositivadosTelevendas,
	CAST(COALESCE(tel.ValorTelevendas, 0) AS NUMERIC(18,2)) AS ValorTelevendas,
	COALESCE(bees.PedidosBeesTodos, 0) AS PedidosBeesTodos,
	CAST(COALESCE(bees.ValorBeesTodos, 0) AS NUMERIC(18,2)) AS ValorBeesTodos,
	COALESCE(bees.PedidosBeesEntram, 0) AS PedidosBeesEntram,
	CAST(COALESCE(bees.ValorBeesEntra, 0) AS NUMERIC(18,2)) AS ValorBeesEntra,
	COALESCE(bees.PositivadosNovosBees, 0) AS PositivadosNovosBees,
	COALESCE(tel.PositivadosTelevendas, 0) + COALESCE(bees.PositivadosNovosBees, 0) AS PositivadosTotal,
	CAST(COALESCE(tel.ValorTelevendas, 0) + COALESCE(bees.ValorBeesEntra, 0) AS NUMERIC(18,2)) AS ValorTotal
FROM
	Tel tel
FULL JOIN
	Bees bees ON bees.Industria = tel.Industria
ORDER BY
	1;

/* ---------------------------------------------------------------------
   2) PEDIDOS BEES DAS OPERADORAS EXCLUSIVAS, COM O MOTIVO
   --------------------------------------------------------------------- */
SELECT
	tmpPed.Industria,
	tblSegUsu.NomeUsuario AS Operadora,
	tmpPed.IDPessoaCliente,
	uvwCliOut.NomeCliente,
	tmpPed.IDPedido,
	CAST(tmpPed.DataFaturamento AS DATE) AS DataFaturamento,
	tmpPed.Venda,
	tmpPed.Devolucao,
	tmpPed.TotalVenda,
	CASE
		WHEN tmpPed.ClienteValido = 0 THEN 'NÃO ENTRA - cliente fora da regra do KPI'
		WHEN tmpPed.TotalVenda < @gatilho THEN 'NÃO ENTRA - abaixo do gatilho'
		WHEN tmpPed.Positiva = 1 THEN 'ENTRA - positiva o cliente'
		WHEN tmpPed.JaPositivadoTelevendas = 1 THEN 'ENTRA - só valor (já positivado no televendas)'
		ELSE 'ENTRA - só valor (já positivado por outro pedido BEES)'
	END AS Situacao
FROM
	#tmpPedBees tmpPed
LEFT JOIN
	GS300ERP.dbo.tblSegUsuario tblSegUsu (NOLOCK) ON tblSegUsu.IDUsuario = tmpPed.IDDigitador
LEFT JOIN
	GS300ERP.dbo.uvwClienteOutrasInformacoes uvwCliOut (NOLOCK) ON uvwCliOut.IDCliente = tmpPed.IDPessoaCliente
ORDER BY
	tmpPed.Industria,
	Situacao,
	tmpPed.TotalVenda DESC;

/* ---------------------------------------------------------------------
   3) CONFERÊNCIA BRUTA: total BEES por operadora, sem regra nenhuma
      (qualquer fabricante, sem devolução, sem gatilho)
   --------------------------------------------------------------------- */
SELECT
	tblSegUsu.NomeUsuario AS Operadora,
	tblVenBees.IDDigitador,
	COUNT(DISTINCT tblConVen.IDPedido) AS Pedidos,
	CAST(SUM(tblConVen.Total) AS NUMERIC(18,2)) AS TotalBruto
FROM
	GS300GP.dbo.tblVendasBees tblVenBees (NOLOCK)
JOIN
	GS300BI.dbo.tblConsolidacaoVendas tblConVen (NOLOCK) ON tblConVen.IDPedido = tblVenBees.IDPedido AND tblConVen.IDOperacao = tblVenBees.IDOperacao
LEFT JOIN
	GS300ERP.dbo.tblSegUsuario tblSegUsu (NOLOCK) ON tblSegUsu.IDUsuario = tblVenBees.IDDigitador
WHERE
	tblVenBees.IDDigitador IN (SELECT DISTINCT IDDigitador FROM #tmpRegra) AND
	tblConVen.DataFaturamento >= @dataInicio AND
	tblConVen.DataFaturamento < DATEADD(DAY, 1, @dataFim)
GROUP BY
	tblSegUsu.NomeUsuario,
	tblVenBees.IDDigitador
ORDER BY
	TotalBruto DESC;
