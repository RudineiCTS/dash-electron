import { isAxiosError } from 'axios'
import { api } from '@shared/services/api'

/** Cliente da pessoa que ainda pode positivar: quanto do mix já levou e o que falta. */
export interface ClienteFaltante {
  idCliente: number
  nomeCliente: string | null
  qtdeMarcasExigidas: number
  qtdeMarcasCompradas: number
  qtdeMarcasFaltantes: number
  /** Separadas por vírgula, ex.: "ADVIL, ENO". */
  marcasCompradas: string | null
  marcasFaltantes: string | null
  ultimaCompra: string | null
}

/**
 * Clientes da pessoa que faltam positivar na campanha (script de faltantes da campanha dinâmica).
 * Devolve null quando a campanha não tem esse script (204/404): aí o card não aparece.
 */
export async function getClientesFaltantes(idCampaign: number, idPessoa: number, signal?: AbortSignal): Promise<ClienteFaltante[] | null> {
  try {
    const response = await api.get<ClienteFaltante[] | ''>(`campanhas/${idCampaign}/faltantes`, { params: { idPessoa }, signal })
    if (response.status === 204 || !Array.isArray(response.data)) return null
    return response.data
  } catch (err) {
    if (isAxiosError(err) && err.response?.status === 404) return null
    throw err
  }
}
