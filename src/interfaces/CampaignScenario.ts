export interface ScenarioOption {
  idScenario: number;
  description: string;
}

export interface CampaignScenarioOptions {
  /** Cenário principal do mês de apuração; nulo se a API não conseguiu determinar. */
  defaultScenarioId: number | null;
  scenarios: ScenarioOption[];
}
