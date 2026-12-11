/* ==========================================================================================================
   CAMPANHA TELEVENDAS DINÂMICA - SCRIPTS DE APURAÇÃO

   O que este script faz (rodar no banco GS300GP):
     Cria a tabela dbo.tblCampanhaTelevendasScriptDinamico, que guarda os dois scripts de cada campanha de
     televendas dinâmica (tblCampanhaTelevendas.Dinamica = 1):
       - ScriptResultado: apaga e regrava tblCampanhaTelevendasResultado da campanha (valor para o relatório).
       - ScriptDetalhado: devolve os pedidos considerados na apuração (detalhado).

   Uma linha por campanha (chave = IDCampanhaTelevendas). A tela "Campanhas dinâmicas" do Compass lista as
   campanhas dinâmicas da competência, inclui, mostra, edita, executa e exclui esses scripts pela API (rota
   api/campanha-televendas-dinamica).
     - Incluir marca a campanha como dinâmica (tblCampanhaTelevendas.Dinamica = 1).
     - Executar roda o ScriptResultado salvo numa transação (commit só se tudo der certo) e guarda aqui
       data, usuário, sucesso/erro e duração da última execução.
     - Excluir apaga só a linha desta tabela: a campanha em tblCampanhaTelevendas e o resultado já gravado
       em tblCampanhaTelevendasResultado não são alterados.

   A API precisa de permissão de escrita em tblCampanhaTelevendasResultado (o script apaga e regrava o
   resultado) e de leitura nos bancos que o script consulta (GS300ERP, GS300BI).

   Este script NÃO foi executado em nenhum banco. Rode primeiro em homologação.
   ========================================================================================================== */

USE [GS300GP]
GO

IF OBJECT_ID('dbo.tblCampanhaTelevendasScriptDinamico', 'U') IS NULL
BEGIN
	CREATE TABLE dbo.tblCampanhaTelevendasScriptDinamico
	(
		IDCampanhaTelevendas INT            NOT NULL,
		ScriptResultado      NVARCHAR(MAX)  NOT NULL,
		ScriptDetalhado      NVARCHAR(MAX)  NULL,
		DataCadastro         DATETIME       NOT NULL CONSTRAINT DF_tblCampanhaTelevendasScriptDinamico_DataCadastro DEFAULT (GETDATE()),
		UsuarioCadastro      VARCHAR(100)   NULL,
		DataAlteracao        DATETIME       NULL,
		UsuarioAlteracao     VARCHAR(100)   NULL,
		/* última execução do ScriptResultado pelo app (botão "Executar") */
		DataUltimaExecucao   DATETIME       NULL,
		UsuarioUltimaExecucao VARCHAR(100)  NULL,
		SucessoUltimaExecucao BIT           NULL,
		MensagemUltimaExecucao NVARCHAR(2000) NULL,
		DuracaoUltimaExecucaoMs INT         NULL,

		CONSTRAINT PK_tblCampanhaTelevendasScriptDinamico PRIMARY KEY CLUSTERED (IDCampanhaTelevendas),
		CONSTRAINT FK_tblCampanhaTelevendasScriptDinamico_tblCampanhaTelevendas
			FOREIGN KEY (IDCampanhaTelevendas) REFERENCES dbo.tblCampanhaTelevendas (IDCampanhaTelevendas)
	);
END
GO

/* Se a tabela já tiver sido criada pela primeira versão deste script, acrescenta as colunas de execução. */
IF COL_LENGTH('dbo.tblCampanhaTelevendasScriptDinamico', 'DataUltimaExecucao') IS NULL
	ALTER TABLE dbo.tblCampanhaTelevendasScriptDinamico ADD
		DataUltimaExecucao      DATETIME        NULL,
		UsuarioUltimaExecucao   VARCHAR(100)    NULL,
		SucessoUltimaExecucao   BIT             NULL,
		MensagemUltimaExecucao  NVARCHAR(2000)  NULL,
		DuracaoUltimaExecucaoMs INT             NULL;
GO

/* Script de "faltantes" (card "Falta para positivar" do web): recebe @IDPessoaTelevendas e devolve uma linha
   por cliente da pessoa com o que falta para positivar. Opcional; a API lê e grava em rotas próprias. */
IF COL_LENGTH('dbo.tblCampanhaTelevendasScriptDinamico', 'ScriptFaltantes') IS NULL
	ALTER TABLE dbo.tblCampanhaTelevendasScriptDinamico ADD ScriptFaltantes NVARCHAR(MAX) NULL;
GO

/* ==========================================================================================================
   CONFERÊNCIA
   ========================================================================================================== */
-- SELECT tblCamTel.IDCampanhaTelevendas, tblCamTel.DescricaoCampanha, tblCamTel.DataCompetencia,
--        LEN(tblScr.ScriptResultado) TamanhoResultado, LEN(tblScr.ScriptDetalhado) TamanhoDetalhado,
--        tblScr.DataAlteracao, tblScr.UsuarioAlteracao
-- FROM dbo.tblCampanhaTelevendas tblCamTel WITH (NOLOCK)
-- LEFT JOIN dbo.tblCampanhaTelevendasScriptDinamico tblScr WITH (NOLOCK) ON tblScr.IDCampanhaTelevendas = tblCamTel.IDCampanhaTelevendas
-- WHERE tblCamTel.Dinamica = 1
-- ORDER BY tblCamTel.DataCompetencia DESC, tblCamTel.IDCampanhaTelevendas;
