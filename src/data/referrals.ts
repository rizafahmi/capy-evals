export interface ProviderReferral {
  name: string;
  url: string;
  description: string;
}

export const PROVIDER_REFERRALS: Record<string, ProviderReferral> = {
  agentrouter: {
    name: 'AgentRouter',
    url: 'https://agentrouter.org/register?aff=pWPV',
    description:
      'Multi-model API gateway - signing up through this link supports future Capy Bench eval runs.',
  },
  terarouter: {
    name: 'Tera Router',
    url: 'https://app.terarouter.xyz/r/RIZAFAHMI',
    description:
      'Multi-model API gateway behind several published runs - signing up through this link supports future evals.',
  },
};

export function normalizeProviderKey(provider?: string): string {
  return (provider ?? '').trim().toLowerCase().replace(/[\s_-]+/g, '');
}

export function getProviderReferral(provider?: string): ProviderReferral | undefined {
  const key = normalizeProviderKey(provider);
  if (!key) return undefined;
  return PROVIDER_REFERRALS[key];
}
