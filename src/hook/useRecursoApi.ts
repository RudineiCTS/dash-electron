import { useCallback, useEffect, useState } from "react";
import { isCancel } from "axios";
import { erroDaApi } from "../services/campanhaFarmaResultado";

/**
 * Busca um recurso da API e cancela a chamada anterior quando as dependências mudam ou a tela sai.
 * Mesmo comportamento do useApiResource do site web.
 */
export function useRecursoApi<T>(buscar: (signal: AbortSignal) => Promise<T>, deps: readonly unknown[]) {
  const [estado, setEstado] = useState<{ data: T | null; loading: boolean; error: string | null }>({
    data: null,
    loading: true,
    error: null,
  });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setEstado({ data: null, loading: true, error: null });
    buscar(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setEstado({ data, loading: false, error: null });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isCancel(err)) return;
        setEstado({ data: null, loading: false, error: erroDaApi(err, "Não foi possível carregar os dados.").message });
      });
    return () => controller.abort();
  }, [...deps, tentativa]);

  const recarregar = useCallback(() => setTentativa((n) => n + 1), []);
  return { ...estado, recarregar };
}
