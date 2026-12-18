import { ReactNode, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { FiArrowLeft, FiFileText, FiPlay, FiUpload, FiX } from "react-icons/fi";
import dayjs from "dayjs";
import { useConferenciaRelatorio } from "../hook/useConferenciaRelatorio";
import { TabelaConferencia } from "../components/ComponentesFarma/InserirCampanhaDinamica/TabelaConferencia";
import { formatCurrency } from "../utils/formateCurrency";

const estiloInput =
  "h-12 w-full rounded-lg border border-other-border bg-other-card px-4 text-sm text-other-text outline-none focus:border-[#32307B] disabled:opacity-60";

function Campo({ rotulo, children, className = "" }: { rotulo: string; children: ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1.5 text-xs font-semibold text-other-muted ${className}`}>
      {rotulo}
      {children}
    </label>
  );
}

function Secao({ numero, titulo, children }: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-other-border bg-other-card p-6">
      <h2 className="flex items-center gap-3 text-base font-bold text-other-text">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#32307B] text-xs text-white">{numero}</span>
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function Indicador({ rotulo, valor, destaque = "" }: { rotulo: string; valor: ReactNode; destaque?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-other-border bg-other-bg px-4 py-3">
      <span className="text-xs font-semibold text-other-muted">{rotulo}</span>
      <span className={`text-lg font-bold ${destaque || "text-other-text"}`}>{valor}</span>
    </div>
  );
}

const dataBr = (iso: string | null | undefined) => (iso ? dayjs(iso).format("DD/MM/YYYY") : "-");

export function FarmaConferenciaRelatorio() {
  const h = useConferenciaRelatorio();
  const navigate = useNavigate();
  const arquivoRef = useRef<HTMLInputElement>(null);

  const periodo = h.relatorio?.periodo ?? null;
  const podeExecutar = !!h.campanha && !!h.idScript && !h.executando && !h.vendedores?.erro;

  return (
    <div className="flex flex-col gap-6 p-10">
      <button
        type="button"
        onClick={() => navigate("/farma")}
        aria-label="Voltar para o início do Campanha Farma"
        className="-mb-2 flex w-fit items-center gap-2 text-sm text-other-muted transition-colors hover:text-other-text cursor-pointer"
      >
        <FiArrowLeft size={18} /> Voltar
      </button>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-other-text">Conferência com relatório</h1>
          <p className="text-sm text-other-muted">
            Envie o relatório mensal de campanhas, escolha a campanha e compare, participante a participante, com o
            script salvo no sistema.
          </p>
        </div>

        <Campo rotulo="Competência">
          <input
            type="month"
            value={h.competencia}
            onChange={(e) => e.target.value && h.setCompetencia(e.target.value)}
            className={`${estiloInput} w-48`}
          />
        </Campo>
      </header>

      {h.erro && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{h.erro}</div>
      )}

      <Secao numero={1} titulo="Relatório recebido">
        <input
          ref={arquivoRef}
          type="file"
          accept=".xlsb,.xlsx,.xls"
          className="hidden"
          onChange={(e) => {
            const arquivo = e.target.files?.[0];
            if (arquivo) h.carregarArquivo(arquivo);
            e.target.value = "";
          }}
        />

        {!h.relatorio ? (
          <button
            type="button"
            onClick={() => arquivoRef.current?.click()}
            disabled={h.lendo}
            className="flex h-28 w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-other-border text-sm text-other-muted transition-colors hover:border-[#32307B] hover:text-other-text cursor-pointer disabled:opacity-60"
          >
            <FiUpload size={22} />
            {h.lendo ? "Lendo o relatório..." : "Clique para escolher o relatório (.xlsb, .xlsx ou .xls)"}
          </button>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3 text-sm text-other-text">
              <FiFileText size={18} className="text-other-muted" />
              <span className="font-semibold">{h.relatorio.nomeArquivo}</span>
              <span className="text-other-muted">· {h.relatorio.campanhas.length} campanhas</span>
              <button
                type="button"
                onClick={h.limparArquivo}
                className="ml-auto flex items-center gap-1 text-xs text-other-muted hover:text-other-text cursor-pointer"
              >
                <FiX size={14} /> Trocar arquivo
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Indicador rotulo="Início do mês" valor={dataBr(periodo?.inicio)} />
              <Indicador rotulo="Fim do mês" valor={dataBr(periodo?.fim)} />
              <Indicador
                rotulo="Dias úteis realizados"
                valor={periodo ? `${periodo.diasRealizados} de ${periodo.diasUteis ?? "-"}` : "-"}
              />
              <Indicador rotulo="Dados até (corte)" valor={dataBr(periodo?.dataCorte)} />
            </div>
            {!periodo && (
              <p className="text-xs text-amber-700">
                Não achei a aba de datas (BASE DATA) no relatório: informe a data de corte no passo 3.
              </p>
            )}
          </div>
        )}
      </Secao>

      {h.relatorio && (
        <Secao numero={2} titulo="Campanha do relatório">
          <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <Campo rotulo={`Campanha (${h.campanhasVisiveis.length} ${h.mostrarTodas ? "no relatório" : "fecham no mês"})`}>
              <select value={h.campanha?.aba ?? ""} onChange={(e) => h.escolherCampanha(e.target.value)} className={estiloInput}>
                <option value="">Escolha a campanha</option>
                {h.campanhasVisiveis.map((c) => (
                  <option key={c.aba} value={c.aba}>
                    {c.nome}
                    {c.periodo ? ` · ${c.periodo}` : " · sem período"}
                  </option>
                ))}
              </select>
            </Campo>

            <Campo rotulo="Coluna na aba SUPERVISOR">
              <select
                value={h.colunaSupervisor}
                onChange={(e) => h.setColunaSupervisor(Number(e.target.value))}
                disabled={!h.campanha || !h.relatorio.supervisor}
                className={estiloInput}
              >
                <option value={-1}>Não comparar supervisores</option>
                {h.relatorio.supervisor?.colunasRealizado.map((c) => (
                  <option key={c.coluna} value={c.coluna}>
                    {c.rotulo}
                  </option>
                ))}
              </select>
            </Campo>

            <Campo rotulo="Coluna na aba GERENTE">
              <select
                value={h.colunaGerente}
                onChange={(e) => h.setColunaGerente(Number(e.target.value))}
                disabled={!h.campanha || !h.relatorio.gerente}
                className={estiloInput}
              >
                <option value={-1}>Não comparar gerentes</option>
                {h.relatorio.gerente?.colunasRealizado.map((c) => (
                  <option key={c.coluna} value={c.coluna}>
                    {c.rotulo}
                  </option>
                ))}
              </select>
            </Campo>
          </div>

          <label className="flex items-center gap-2 text-sm text-other-muted">
            <input type="checkbox" checked={h.mostrarTodas} onChange={(e) => h.setMostrarTodas(e.target.checked)} />
            Mostrar também as campanhas que fecham em outro mês ou sem período
          </label>

          {h.campanha && h.vendedores && (
            <p className={`text-xs ${h.vendedores.erro ? "text-red-600" : "text-other-muted"}`}>
              {h.vendedores.erro ??
                `Vendedores e Grandes Contas: ${h.vendedores.linhas.length} linhas da aba "${h.campanha.aba}" (coluna REALIZADO).`}
            </p>
          )}
        </Secao>
      )}

      {h.campanha && (
        <Secao numero={3} titulo="Script do sistema">
          <div className="grid items-end gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]">
            <Campo rotulo={`Script salvo em ${dayjs(h.dataCompetencia).format("MM/YYYY")}`}>
              <select
                value={h.idScript}
                onChange={(e) => h.setIdScript(e.target.value)}
                disabled={h.carregandoScripts}
                className={estiloInput}
              >
                <option value="">{h.carregandoScripts ? "Carregando..." : "Escolha o script da campanha"}</option>
                {h.scripts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome}
                    {s.idCampanha ? ` · campanha ${s.idCampanha}` : ""}
                  </option>
                ))}
              </select>
            </Campo>

            <Campo rotulo="Data final para comparar">
              <input
                type="date"
                value={h.dataCorte}
                onChange={(e) => h.setDataCorte(e.target.value)}
                className={estiloInput}
              />
            </Campo>

            <button
              type="button"
              onClick={h.executar}
              disabled={!podeExecutar}
              className="flex h-12 items-center gap-2 rounded-lg bg-[#32307B] px-6 text-sm font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FiPlay size={16} />
              {h.executando ? "Executando..." : "Executar e comparar"}
            </button>
          </div>

          <p className="text-xs text-other-muted">
            O script roda só para leitura, com a data final trocada pela data de corte do relatório (o script salvo não
            muda). {h.scripts.length === 0 && !h.carregandoScripts && "Nenhum script salvo nesta competência: salve na tela Inserir campanha dinâmica."}
          </p>
          {h.avisoExecucao && <p className="text-xs text-amber-700">{h.avisoExecucao}</p>}
        </Secao>
      )}

      {h.retorno && h.resumo && (
        <Secao numero={4} titulo={`Comparação · ${h.campanha?.nome ?? ""}`}>
          {h.retornoDesatualizado && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-700">
              O script ou a data final mudou depois da execução: clique em "Executar e comparar" de novo.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Indicador rotulo="Participantes" valor={h.resumo.total} />
            <Indicador rotulo="Batendo" valor={h.resumo.ok} destaque="text-green-700" />
            <Indicador
              rotulo="Com divergência"
              valor={h.resumo.divergentes + h.resumo.soSistema + h.resumo.soPlanilha + h.resumo.ambiguos}
              destaque={h.resumo.total - h.resumo.ok > 0 ? "text-red-600" : "text-other-text"}
            />
            <Indicador rotulo="Soma das diferenças" valor={formatCurrency(h.resumo.somaDifValor)} />
            <Campo rotulo="Tolerância (R$)">
              <input
                type="number"
                min={0}
                step={0.01}
                value={h.tolerancia}
                onChange={(e) => h.setTolerancia(Math.max(0, Number(e.target.value) || 0))}
                className={estiloInput}
              />
            </Campo>
          </div>

          {h.avisos.length > 0 && (
            <ul className="list-disc rounded-lg border border-amber-200 bg-amber-50 py-2 pl-8 pr-4 text-xs text-amber-800">
              {h.avisos.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          )}

          <TabelaConferencia
            resultados={h.resultados}
            tolerancia={h.tolerancia}
            onBaixar={h.baixar}
            mostrarPremio={false}
            rotuloBase="relatório"
          />
        </Secao>
      )}
    </div>
  );
}
