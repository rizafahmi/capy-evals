export interface TokenRateTier {
  label: string;
  inputPerMillionUsd: number;
  cachedInputPerMillionUsd: number;
  outputPerMillionUsd: number;
  notes?: string;
}

export interface ModelPricingProfile {
  modelKey: string;
  displayName: string;
  provider: string;
  billedTier: TokenRateTier;
  standardApiTier: TokenRateTier;
  comparisonTier?: TokenRateTier;
  pricingBadge?: string;
  pricingStatusNote?: string;
}

export const MODEL_PRICING_CATALOG: Record<string, ModelPricingProfile> = {
  'gemini-3.8-flash-high': {
    modelKey: 'gemini-3.8-flash-high',
    displayName: 'gemini-3.8-flash-high',
    provider: 'Gemini',
    billedTier: {
      label: '2026 Standard API',
      inputPerMillionUsd: 0.75,
      cachedInputPerMillionUsd: 0.075,
      outputPerMillionUsd: 3.75,
      notes: '90% context caching discount',
    },
    standardApiTier: {
      label: '2026 Standard API',
      inputPerMillionUsd: 0.75,
      cachedInputPerMillionUsd: 0.075,
      outputPerMillionUsd: 3.75,
    },
    comparisonTier: {
      label: '2027 Standard API',
      inputPerMillionUsd: 1.5,
      cachedInputPerMillionUsd: 0.15,
      outputPerMillionUsd: 7.5,
    },
  },
  'gpt-6-sol': {
    modelKey: 'gpt-6-sol',
    displayName: 'gpt-6-sol',
    provider: 'OpenAI Codex',
    billedTier: {
      label: 'gpt-6-sol API (90% cache off)',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.2,
      outputPerMillionUsd: 10.0,
    },
    standardApiTier: {
      label: 'gpt-6-sol API',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.2,
      outputPerMillionUsd: 10.0,
    },
    comparisonTier: {
      label: 'gpt-6.1-sol API (95% cache off)',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.1,
      outputPerMillionUsd: 10.0,
    },
  },
  'gpt-6.1-sol': {
    modelKey: 'gpt-6.1-sol',
    displayName: 'gpt-6.1-sol',
    provider: 'OpenAI Codex',
    billedTier: {
      label: 'gpt-6.1-sol API (95% cache off)',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.1,
      outputPerMillionUsd: 10.0,
    },
    standardApiTier: {
      label: 'gpt-6.1-sol API',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.1,
      outputPerMillionUsd: 10.0,
    },
    comparisonTier: {
      label: 'gpt-6-sol API (90% cache off)',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.2,
      outputPerMillionUsd: 10.0,
    },
  },
  'gpt-6.2-sol': {
    modelKey: 'gpt-6.2-sol',
    displayName: 'gpt-6.2-sol',
    provider: 'OpenAI Codex',
    billedTier: {
      label: 'gpt-6.2-sol API (95% cache off)',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.1,
      outputPerMillionUsd: 10.0,
    },
    standardApiTier: {
      label: 'gpt-6.2-sol API',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.1,
      outputPerMillionUsd: 10.0,
    },
    comparisonTier: {
      label: 'gpt-6.1-sol API (95% cache off)',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.1,
      outputPerMillionUsd: 10.0,
    },
  },
  'gpt-6.3-astra': {
    modelKey: 'gpt-6.3-astra',
    displayName: 'gpt-6.3-astra',
    provider: 'OpenAI Codex',
    billedTier: {
      label: 'gpt-6.3-astra API (95% cache off)',
      inputPerMillionUsd: 8.0,
      cachedInputPerMillionUsd: 0.4,
      outputPerMillionUsd: 40.0,
    },
    standardApiTier: {
      label: 'gpt-6.3-astra API',
      inputPerMillionUsd: 8.0,
      cachedInputPerMillionUsd: 0.4,
      outputPerMillionUsd: 40.0,
    },
    comparisonTier: {
      label: 'gpt-6.2-sol API (95% cache off)',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.1,
      outputPerMillionUsd: 10.0,
    },
  },
  'gpt-6.1-terra': {
    modelKey: 'gpt-6.1-terra',
    displayName: 'gpt-6.1-terra',
    provider: 'OpenAI Codex',
    billedTier: {
      label: 'gpt-6.1-terra API (95% cache off)',
      inputPerMillionUsd: 1.0,
      cachedInputPerMillionUsd: 0.05,
      outputPerMillionUsd: 5.0,
    },
    standardApiTier: {
      label: 'gpt-6.1-terra API',
      inputPerMillionUsd: 1.0,
      cachedInputPerMillionUsd: 0.05,
      outputPerMillionUsd: 5.0,
    },
    comparisonTier: {
      label: 'gpt-6.1-sol API (95% cache off)',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.1,
      outputPerMillionUsd: 10.0,
    },
  },
  'auto (grok-4.5)': {
    modelKey: 'auto (grok-4.5)',
    displayName: 'auto (grok-4.5)',
    provider: 'Cursor',
    billedTier: {
      label: 'Cursor Included Free Tier',
      inputPerMillionUsd: 0,
      cachedInputPerMillionUsd: 0,
      outputPerMillionUsd: 0,
    },
    standardApiTier: {
      label: 'Cursor Auto API',
      inputPerMillionUsd: 1.25,
      cachedInputPerMillionUsd: 0.25,
      outputPerMillionUsd: 6.0,
    },
    comparisonTier: {
      label: 'Cursor Auto API',
      inputPerMillionUsd: 1.25,
      cachedInputPerMillionUsd: 0.25,
      outputPerMillionUsd: 6.0,
    },
  },
  'openrouter/laguna-s-2.1:free': {
    modelKey: 'openrouter/laguna-s-2.1:free',
    displayName: 'openrouter/laguna-s-2.1:free',
    provider: 'Poolside',
    billedTier: {
      label: 'OpenRouter :free Tier',
      inputPerMillionUsd: 0,
      cachedInputPerMillionUsd: 0,
      outputPerMillionUsd: 0,
    },
    standardApiTier: {
      label: 'OpenRouter :free Tier',
      inputPerMillionUsd: 0,
      cachedInputPerMillionUsd: 0,
      outputPerMillionUsd: 0,
    },
    pricingBadge: 'free tier',
    pricingStatusNote: 'OpenRouter shared :free pool ($0.00 billed at time of run)',
  },
  'ernie-5.5-flash-preview:free': {
    modelKey: 'ernie-5.5-flash-preview:free',
    displayName: 'ernie-5.5-flash-preview:free',
    provider: 'OpenRouter',
    billedTier: {
      label: 'OpenRouter :free Tier',
      inputPerMillionUsd: 0,
      cachedInputPerMillionUsd: 0,
      outputPerMillionUsd: 0,
      notes: 'OpenRouter shared :free pool ($0.00 billed; capped at 50 free requests/day without $10 credits)',
    },
    standardApiTier: {
      label: 'OpenRouter :free Tier',
      inputPerMillionUsd: 0,
      cachedInputPerMillionUsd: 0,
      outputPerMillionUsd: 0,
    },
    pricingBadge: 'free tier',
    pricingStatusNote:
      'OpenRouter shared :free pool ($0.00 billed across 10 active daily-quota sessions, Nov 21 – Dec 1 2026)',
  },
  'tinsel-alpha': {
    modelKey: 'tinsel-alpha',
    displayName: 'tinsel-alpha',
    provider: 'OpenRouter',
    billedTier: {
      label: 'OpenRouter Stealth Alpha Tier',
      inputPerMillionUsd: 0,
      cachedInputPerMillionUsd: 0,
      outputPerMillionUsd: 0,
      notes: 'Stealth alpha model (openrouter/stealth/tinsel-alpha), billed $0.00 during free testing (Dec 2026); standard API pricing TBD',
    },
    standardApiTier: {
      label: 'OpenRouter Stealth Alpha Tier',
      inputPerMillionUsd: 0,
      cachedInputPerMillionUsd: 0,
      outputPerMillionUsd: 0,
    },
    pricingBadge: 'free (stealth alpha)',
    pricingStatusNote:
      'OpenRouter stealth alpha model (openrouter/stealth/tinsel-alpha) billed $0.00 across all 231 turns (Dec 2026); permanent API pricing TBD',
  },
  'muse-spark-1.3-contributor': {
    modelKey: 'muse-spark-1.3-contributor',
    displayName: 'muse-spark-1.3-contributor',
    provider: 'Meta',
    billedTier: {
      label: '2026 Contributor API (98% cache off)',
      inputPerMillionUsd: 0.1,
      cachedInputPerMillionUsd: 0.002,
      outputPerMillionUsd: 0.2,
    },
    standardApiTier: {
      label: '2026 Contributor API',
      inputPerMillionUsd: 0.1,
      cachedInputPerMillionUsd: 0.002,
      outputPerMillionUsd: 0.2,
    },
  },
  'muse-ember-1.1': {
    modelKey: 'muse-ember-1.1',
    displayName: 'muse-ember-1.1',
    provider: 'Meta',
    billedTier: {
      label: '2026 Meta Muse Ember 1.1 API (97.1% cache off)',
      inputPerMillionUsd: 0.07,
      cachedInputPerMillionUsd: 0.002,
      outputPerMillionUsd: 0.35,
      notes: 'Transcript-logged Meta API rates ($0.07/$0.002/$0.35 per 1M; ~1,000 IDR on dashboard)',
    },
    standardApiTier: {
      label: '2026 Meta Muse Ember 1.1 API',
      inputPerMillionUsd: 0.07,
      cachedInputPerMillionUsd: 0.002,
      outputPerMillionUsd: 0.35,
    },
    comparisonTier: {
      label: '2026 Meta Muse Spark 1.3 API',
      inputPerMillionUsd: 0.1,
      cachedInputPerMillionUsd: 0.002,
      outputPerMillionUsd: 0.2,
    },
    pricingBadge: '97.1% cache off ($0.002/1M)',
    pricingStatusNote:
      'Transcript-logged Meta API rates ($0.07/$0.002/$0.35 per 1M; $0.0597 total ≈ 1,000 IDR on dashboard)',
  },
  'glm-5.3-flash': {
    modelKey: 'glm-5.3-flash',
    displayName: 'glm-5.3-flash',
    provider: 'Z.ai',
    billedTier: {
      label: '2026 Z.ai Flash API',
      inputPerMillionUsd: 0.15,
      cachedInputPerMillionUsd: 0.03,
      outputPerMillionUsd: 0.5,
    },
    standardApiTier: {
      label: '2026 Z.ai Flash API',
      inputPerMillionUsd: 0.15,
      cachedInputPerMillionUsd: 0.03,
      outputPerMillionUsd: 0.5,
    },
  },
  'glm-5.3': {
    modelKey: 'glm-5.3',
    displayName: 'glm-5.3',
    provider: 'Z.ai',
    billedTier: {
      label: '2026 Z.ai Flagship API',
      inputPerMillionUsd: 1.4,
      cachedInputPerMillionUsd: 0.26,
      outputPerMillionUsd: 4.4,
    },
    standardApiTier: {
      label: '2026 Z.ai Flagship API',
      inputPerMillionUsd: 1.4,
      cachedInputPerMillionUsd: 0.26,
      outputPerMillionUsd: 4.4,
    },
  },
  'glm-5.4': {
    modelKey: 'glm-5.4',
    displayName: 'glm-5.4',
    provider: 'Z.ai via custom proxy',
    billedTier: {
      label: 'crux/glm-5.4 API (81.4% cache off)',
      inputPerMillionUsd: 1.4,
      cachedInputPerMillionUsd: 0.26,
      outputPerMillionUsd: 4.4,
      notes: 'Transcript-logged crux rates ($1.40/$0.26/$4.40 per 1M)',
    },
    standardApiTier: {
      label: '2026 Z.ai Flagship API',
      inputPerMillionUsd: 1.4,
      cachedInputPerMillionUsd: 0.26,
      outputPerMillionUsd: 4.4,
    },
    pricingBadge: '81.4% cache off ($0.26/1M)',
    pricingStatusNote:
      'Transcript-logged crux/glm-5.4 rates ($1.40/$0.26/$4.40 per 1M, 81.4% cache off; $12.3433 total in JSONL)',
  },
  'deepseek-flash': {
    modelKey: 'deepseek-flash',
    displayName: 'deepseek-flash',
    provider: 'DeepSeek',
    billedTier: {
      label: '2026 DeepSeek Flash API — Peak (98% cache off)',
      inputPerMillionUsd: 0.3,
      cachedInputPerMillionUsd: 0.006,
      outputPerMillionUsd: 1.2,
      notes: 'Peak window (01:00–04:00 & 06:00–10:00 UTC Mon–Fri)',
    },
    standardApiTier: {
      label: '2026 DeepSeek Flash API — Peak',
      inputPerMillionUsd: 0.3,
      cachedInputPerMillionUsd: 0.006,
      outputPerMillionUsd: 1.2,
    },
    comparisonTier: {
      label: '2026 DeepSeek Flash API — Off-Peak (50% off)',
      inputPerMillionUsd: 0.15,
      cachedInputPerMillionUsd: 0.003,
      outputPerMillionUsd: 0.6,
    },
  },
  'deepseek-v4-flash': {
    modelKey: 'deepseek-v4-flash',
    displayName: 'deepseek-v4-flash',
    provider: 'DeepSeek',
    billedTier: {
      label: '2026 DeepSeek Flash API — Off-Peak (98% cache off)',
      inputPerMillionUsd: 0.15,
      cachedInputPerMillionUsd: 0.003,
      outputPerMillionUsd: 0.6,
      notes: 'Legacy alias routing to DeepSeek-V4.1-Flash-1017; billed Off-Peak (¥1.00/¥0.02/¥4.00 per 1M)',
    },
    standardApiTier: {
      label: '2026 DeepSeek Flash API — Off-Peak',
      inputPerMillionUsd: 0.15,
      cachedInputPerMillionUsd: 0.003,
      outputPerMillionUsd: 0.6,
    },
    comparisonTier: {
      label: '2026 DeepSeek Flash API — Peak',
      inputPerMillionUsd: 0.3,
      cachedInputPerMillionUsd: 0.006,
      outputPerMillionUsd: 1.2,
    },
    pricingBadge: 'off-peak (50% off)',
    pricingStatusNote:
      'Legacy alias for deepseek-flash (DeepSeek-V4.1-Flash-1017), billed at Off-Peak rates (50% off Peak; ¥0.84 on CNY dashboard)',
  },
  'deepseek-v4.1-flash': {
    modelKey: 'deepseek-v4.1-flash',
    displayName: 'deepseek-v4.1-flash',
    provider: 'Netra',
    billedTier: {
      label: '2026 Netra Standard API (83.3% cache off)',
      inputPerMillionUsd: 0.3,
      cachedInputPerMillionUsd: 0.05,
      outputPerMillionUsd: 1.2,
      notes: 'Transcript-logged Netra rates ($0.30/$0.05/$1.20 per 1M) on netra.sh',
    },
    standardApiTier: {
      label: '2026 Netra Standard API',
      inputPerMillionUsd: 0.3,
      cachedInputPerMillionUsd: 0.05,
      outputPerMillionUsd: 1.2,
    },
    comparisonTier: {
      label: '2026 DeepSeek Flash API — Peak (98% cache off)',
      inputPerMillionUsd: 0.3,
      cachedInputPerMillionUsd: 0.006,
      outputPerMillionUsd: 1.2,
    },
    pricingBadge: '83.3% cache off ($0.05/1M)',
    pricingStatusNote:
      'Transcript-logged Netra standard rates ($0.30/$0.05/$1.20 per 1M; $1.17 total vs. $0.37 DeepSeek Direct Peak / $0.19 Off-Peak)',
  },
  'deepseek-v4.1-flash:uncensored': {
    modelKey: 'deepseek-v4.1-flash:uncensored',
    displayName: 'deepseek-v4.1-flash:uncensored',
    provider: 'Netra',
    billedTier: {
      label: '2026 Netra Uncensored Flat API (0% cache off)',
      inputPerMillionUsd: 0.275,
      cachedInputPerMillionUsd: 0.275,
      outputPerMillionUsd: 0.275,
      notes: 'Transcript-logged flat $0.275/1M across uncached, cached, and output tokens on netra.sh',
    },
    standardApiTier: {
      label: '2026 Netra Uncensored Flat API',
      inputPerMillionUsd: 0.275,
      cachedInputPerMillionUsd: 0.275,
      outputPerMillionUsd: 0.275,
    },
    comparisonTier: {
      label: '2026 Netra Standard DeepSeek V4.1 Flash API',
      inputPerMillionUsd: 0.3,
      cachedInputPerMillionUsd: 0.05,
      outputPerMillionUsd: 1.2,
    },
    pricingBadge: 'flat $0.275/1M (0% cache off)',
    pricingStatusNote:
      'Transcript-logged flat $0.275/1M across uncached, cached, and output tokens on netra.sh ($3.16 total vs. $0.78 at Netra standard $0.30/$0.05/$1.20 rates)',
  },
  'deepseek-v4.1-flash-1017-uncensored': {
    modelKey: 'deepseek-v4.1-flash-1017-uncensored',
    displayName: 'deepseek-v4.1-flash-1017-uncensored',
    provider: 'TeraRouter',
    billedTier: {
      label: '2026 TeraRouter API (92.3% cache off)',
      inputPerMillionUsd: 0.65,
      cachedInputPerMillionUsd: 0.05,
      outputPerMillionUsd: 1.4,
      notes: 'Transcript-logged TeraRouter rates ($0.65/$0.05/$1.40 per 1M)',
    },
    standardApiTier: {
      label: '2026 TeraRouter API',
      inputPerMillionUsd: 0.65,
      cachedInputPerMillionUsd: 0.05,
      outputPerMillionUsd: 1.4,
    },
    comparisonTier: {
      label: '2026 DeepSeek Flash API — Peak (98% cache off)',
      inputPerMillionUsd: 0.3,
      cachedInputPerMillionUsd: 0.006,
      outputPerMillionUsd: 1.2,
    },
    pricingBadge: '92.3% cache off ($0.05/1M)',
    pricingStatusNote:
      'Transcript-logged TeraRouter rates ($0.65/$0.05/$1.40 per 1M; session terminated at Turn 427 with HTTP 402 Wallet empty at $2.83)',
  },
  'qwen4-35b-a3b:free': {
    modelKey: 'qwen4-35b-a3b:free',
    displayName: 'qwen4-35b-a3b:free',
    provider: 'TeraRouter',
    billedTier: {
      label: '2026 TeraRouter Official API',
      inputPerMillionUsd: 0.02,
      cachedInputPerMillionUsd: 0.02,
      outputPerMillionUsd: 0.15,
      notes:
        'TeraRouter lists the :free route at $0 with a wallet-balance eligibility requirement; official model pricing is $0.02 input / $0.15 output per 1M. No cached-input discount is published.',
    },
    standardApiTier: {
      label: '2026 TeraRouter Official API',
      inputPerMillionUsd: 0.02,
      cachedInputPerMillionUsd: 0.02,
      outputPerMillionUsd: 0.15,
    },
    pricingBadge: 'official ($0.02/$0.15)',
    pricingStatusNote:
      'Priced at TeraRouter official rates ($0.02 input / $0.15 output per 1M) instead of the $0 :free tier; no cache discount published',
  },
  'inkling-2-small': {
    modelKey: 'inkling-2-small',
    displayName: 'inkling-2-small',
    provider: 'Thinking Machines',
    billedTier: {
      label: 'OpenCode Limited-Time Free Tier',
      inputPerMillionUsd: 0,
      cachedInputPerMillionUsd: 0,
      outputPerMillionUsd: 0,
      notes: 'Free for a limited time on OpenCode (as of Nov 2026); standard API pricing TBD',
    },
    standardApiTier: {
      label: 'OpenCode Limited-Time Free Tier',
      inputPerMillionUsd: 0,
      cachedInputPerMillionUsd: 0,
      outputPerMillionUsd: 0,
    },
    pricingBadge: 'free (limited time)',
    pricingStatusNote:
      'Billed $0.00 during OpenCode limited-time free access (Nov 2026); permanent API pricing TBD',
  },
  'gemini-4-carbon': {
    modelKey: 'gemini-4-carbon',
    displayName: 'gemini-4-carbon',
    provider: 'Gemini',
    billedTier: {
      label: '2026 Standard API (95% cache off)',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.1,
      outputPerMillionUsd: 10.0,
      notes: '95% context caching discount',
    },
    standardApiTier: {
      label: '2026 Standard API',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.1,
      outputPerMillionUsd: 10.0,
    },
    comparisonTier: {
      label: '2027 Standard API',
      inputPerMillionUsd: 4.0,
      cachedInputPerMillionUsd: 0.2,
      outputPerMillionUsd: 20.0,
    },
  },
  'gemini-4-argon': {
    modelKey: 'gemini-4-argon',
    displayName: 'gemini-4-argon',
    provider: 'Gemini',
    billedTier: {
      label: '2026 Standard API (95% cache off)',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.1,
      outputPerMillionUsd: 10.0,
      notes: '95% context caching discount',
    },
    standardApiTier: {
      label: '2026 Standard API',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.1,
      outputPerMillionUsd: 10.0,
    },
    comparisonTier: {
      label: '2027 Standard API',
      inputPerMillionUsd: 4.0,
      cachedInputPerMillionUsd: 0.2,
      outputPerMillionUsd: 20.0,
    },
  },
  'gemini-4-neon': {
    modelKey: 'gemini-4-neon',
    displayName: 'gemini-4-neon',
    provider: 'Gemini',
    billedTier: {
      label: '2026 Standard API (95% cache off)',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.1,
      outputPerMillionUsd: 10.0,
      notes: '95% context caching discount',
    },
    standardApiTier: {
      label: '2026 Standard API',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.1,
      outputPerMillionUsd: 10.0,
    },
    comparisonTier: {
      label: '2027 Standard API',
      inputPerMillionUsd: 4.0,
      cachedInputPerMillionUsd: 0.2,
      outputPerMillionUsd: 20.0,
    },
  },
  'gemini-4-hydrogen': {
    modelKey: 'gemini-4-hydrogen',
    displayName: 'gemini-4-hydrogen',
    provider: 'Gemini',
    billedTier: {
      label: '2026 Standard API (95% cache off)',
      inputPerMillionUsd: 1.5,
      cachedInputPerMillionUsd: 0.075,
      outputPerMillionUsd: 7.5,
      notes: '95% implicit context caching discount',
    },
    standardApiTier: {
      label: '2026 Standard API',
      inputPerMillionUsd: 1.5,
      cachedInputPerMillionUsd: 0.075,
      outputPerMillionUsd: 7.5,
    },
    comparisonTier: {
      label: '2027 Standard API',
      inputPerMillionUsd: 3.0,
      cachedInputPerMillionUsd: 0.15,
      outputPerMillionUsd: 15.0,
    },
  },
  'gemini-helium': {
    modelKey: 'gemini-helium',
    displayName: 'gemini-helium',
    provider: 'Gemini (Vertex AI)',
    billedTier: {
      label: 'Google Vertex AI (95% cache off)',
      inputPerMillionUsd: 1.5,
      cachedInputPerMillionUsd: 0.075,
      outputPerMillionUsd: 7.5,
      notes: 'Exact Vertex AI rates logged per turn in JSONL ($1.50/$0.075/$7.50 per 1M)',
    },
    standardApiTier: {
      label: 'Google Vertex AI (logged)',
      inputPerMillionUsd: 1.5,
      cachedInputPerMillionUsd: 0.075,
      outputPerMillionUsd: 7.5,
      notes: 'Uses exact transcript-logged Vertex AI rates; separate catalog tier not published in repo',
    },
    pricingBadge: 'Vertex ($1.50/$0.075/$7.50)',
    pricingStatusNote:
      'Transcript-logged Google Vertex AI rates ($1.50/$0.075/$7.50 per 1M, 95% cache off; $1.2105 total in JSONL)',
  },
  'hy4-flash': {
    modelKey: 'hy4-flash',
    displayName: 'hy4-flash',
    provider: 'Tencent',
    billedTier: {
      label: 'OpenCode Limited-Time Free Tier',
      inputPerMillionUsd: 0,
      cachedInputPerMillionUsd: 0,
      outputPerMillionUsd: 0,
      notes: 'Free for a limited time on OpenCode (as of Nov 2026); standard API pricing TBD',
    },
    standardApiTier: {
      label: 'OpenCode Limited-Time Free Tier',
      inputPerMillionUsd: 0,
      cachedInputPerMillionUsd: 0,
      outputPerMillionUsd: 0,
    },
    pricingBadge: 'free (limited time)',
    pricingStatusNote:
      'Billed $0.00 during OpenCode limited-time free access (Nov 2026); permanent API pricing TBD',
  },
  'iceman': {
    modelKey: 'iceman',
    displayName: 'iceman',
    provider: 'OpenCode',
    billedTier: {
      label: 'OpenCode Limited-Time Free Tier',
      inputPerMillionUsd: 0,
      cachedInputPerMillionUsd: 0,
      outputPerMillionUsd: 0,
      notes: 'Stealth model, free for a limited time on OpenCode (as of Nov 2026); standard API pricing TBD',
    },
    standardApiTier: {
      label: 'OpenCode Limited-Time Free Tier',
      inputPerMillionUsd: 0,
      cachedInputPerMillionUsd: 0,
      outputPerMillionUsd: 0,
    },
    pricingBadge: 'free (limited time)',
    pricingStatusNote:
      'Stealth model billed $0.00 during OpenCode limited-time free access (Nov 2026); permanent API pricing TBD',
  },
  'subq-savant-1.4': {
    modelKey: 'subq-savant-1.4',
    displayName: 'subq-savant-1.4',
    provider: 'SubQ',
    billedTier: {
      label: '2026 SubQ Savant 1.4 API (90% cache off)',
      inputPerMillionUsd: 0.1,
      cachedInputPerMillionUsd: 0.01,
      outputPerMillionUsd: 0.5,
      notes: '90% context caching discount; 4M context window (early access)',
    },
    standardApiTier: {
      label: '2026 SubQ Savant 1.4 API',
      inputPerMillionUsd: 0.1,
      cachedInputPerMillionUsd: 0.01,
      outputPerMillionUsd: 0.5,
    },
  },
  'qwen4-max': {
    modelKey: 'qwen4-max',
    displayName: 'qwen4-max',
    provider: 'Qwen via custom proxy',
    billedTier: {
      label: '2026 Alibaba Cloud Model Studio API (95% cache off)',
      inputPerMillionUsd: 1.5,
      cachedInputPerMillionUsd: 0.075,
      outputPerMillionUsd: 4.5,
      notes:
        'Alibaba Cloud Model Studio qwen4-max rates ($1.50/$0.075/$4.50 per 1M); matches JSONL recorded per-turn usage.cost total ($3.8124)',
    },
    standardApiTier: {
      label: '2026 Alibaba Cloud Model Studio API',
      inputPerMillionUsd: 1.5,
      cachedInputPerMillionUsd: 0.075,
      outputPerMillionUsd: 4.5,
    },
    pricingBadge: '95% cache off ($0.075/1M)',
    pricingStatusNote:
      'Alibaba Cloud Model Studio qwen4-max rates ($1.50/$0.075/$4.50 per 1M) over transcript usage ($3.8124 recorded in JSONL; custom proxy crux/qwen4-max)',
  },
  'claude-sonnet-5-6': {
    modelKey: 'claude-sonnet-5-6',
    displayName: 'claude-sonnet-5-6',
    provider: 'Anthropic via custom proxy',
    billedTier: {
      label: '2026 Anthropic Claude Sonnet 5.6 API (95% cache off)',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.1,
      outputPerMillionUsd: 10.0,
      notes:
        'Official Anthropic Claude Sonnet 5.6 rates ($2.00/$0.10/$10.00 per 1M; crux proxy transcript recorded $0.00 per-turn cost)',
    },
    standardApiTier: {
      label: '2026 Anthropic Claude Sonnet 5.6 API',
      inputPerMillionUsd: 2.0,
      cachedInputPerMillionUsd: 0.1,
      outputPerMillionUsd: 10.0,
    },
    pricingBadge: '95% cache off ($0.10/1M)',
    pricingStatusNote:
      'Estimated from official Anthropic Claude Sonnet 5.6 rates ($2.00/$0.10/$10.00 per 1M) over real transcript usage (crux/claude-sonnet-5-6 recorded $0.00 per-turn cost in JSONL)',
  },
  'claude-haiku-5-5': {
    modelKey: 'claude-haiku-5-5',
    displayName: 'claude-haiku-5-5',
    provider: 'Anthropic via custom proxy',
    billedTier: {
      label: '2026 Anthropic Claude Haiku 5.5 API (90% cache off)',
      inputPerMillionUsd: 0.1,
      cachedInputPerMillionUsd: 0.01,
      outputPerMillionUsd: 0.5,
      notes:
        'Official Anthropic Claude Haiku 5.5 rates for prompts up to 100K tokens ($0.10/$0.01/$0.50 per 1M; crux proxy transcript recorded $0.00 per-turn cost)',
    },
    standardApiTier: {
      label: '2026 Anthropic Claude Haiku 5.5 API',
      inputPerMillionUsd: 0.1,
      cachedInputPerMillionUsd: 0.01,
      outputPerMillionUsd: 0.5,
    },
    pricingBadge: '90% cache off ($0.01/1M)',
    pricingStatusNote:
      'Estimated from official Anthropic Claude Haiku 5.5 rates for prompts up to 100K tokens ($0.10/$0.01/$0.50 per 1M) over real transcript usage (crux/claude-haiku-5-5 recorded $0.00 per-turn cost in JSONL)',
  },
  'subq-savant-1.5': {
    modelKey: 'subq-savant-1.5',
    displayName: 'subq-savant-1.5',
    provider: 'SubQ via custom proxy',
    billedTier: {
      label: '2026 SubQ Savant 1.5 API — Estimated (90% cache off)',
      inputPerMillionUsd: 0.05,
      cachedInputPerMillionUsd: 0.005,
      outputPerMillionUsd: 0.25,
      notes:
        'SubQ published rates ($0.05/$0.005/$0.25 per 1M, 90% cache discount); tokens reconstructed from JSONL transcript because custom proxy omitted SSE usage',
    },
    standardApiTier: {
      label: '2026 SubQ Savant 1.5 API',
      inputPerMillionUsd: 0.05,
      cachedInputPerMillionUsd: 0.005,
      outputPerMillionUsd: 0.25,
    },
    comparisonTier: {
      label: '2026 SubQ Savant 1.4 API (90% cache off)',
      inputPerMillionUsd: 0.1,
      cachedInputPerMillionUsd: 0.01,
      outputPerMillionUsd: 0.5,
    },
    pricingBadge: 'est. ($0.05/$0.005/$0.25)',
    pricingStatusNote:
      'Estimated from SubQ published rates ($0.05/$0.005/$0.25 per 1M, 90% cache discount) over SubQ-1.4-calibrated transcript token counts ($0.7477 est.; custom proxy crux/subq-savant-1.5 omitted streaming SSE usage)',
  },
};

export interface NumericTokenBag {
  uncachedInput: number;
  cachedInput: number;
  output: number;
  thinking?: number;
  total?: number;
}

export interface ComputedCostMetrics {
  profile: ModelPricingProfile | null;
  billedCostUsd: number;
  standardApiCostUsd: number;
  uncachedCounterfactualCostUsd: number;
  cacheSavingsUsd: number;
  cacheSavingsPct: number;
  comparisonCostUsd: number | null;
  comparisonLabel: string | null;
}

export function computeTierCostUsd(tokens: NumericTokenBag, tier: TokenRateTier): number {
  const inputCost = (tokens.uncachedInput / 1_000_000) * tier.inputPerMillionUsd;
  const cachedCost = (tokens.cachedInput / 1_000_000) * tier.cachedInputPerMillionUsd;
  const outputCost = (tokens.output / 1_000_000) * tier.outputPerMillionUsd;
  return inputCost + cachedCost + outputCost;
}

export function computeUncachedCounterfactualUsd(
  tokens: NumericTokenBag,
  tier: TokenRateTier
): number {
  const allPromptTokens = tokens.uncachedInput + tokens.cachedInput;
  const promptCost = (allPromptTokens / 1_000_000) * tier.inputPerMillionUsd;
  const outputCost = (tokens.output / 1_000_000) * tier.outputPerMillionUsd;
  return promptCost + outputCost;
}

export function isDeepSeekOffPeakUtc(timestamp?: string): boolean {
  if (!timestamp) return false;
  const dt = new Date(timestamp);
  if (Number.isNaN(dt.getTime())) return false;
  const day = dt.getUTCDay(); // 0=Sun, 6=Sat
  if (day === 0 || day === 6) return true;
  const hour = dt.getUTCHours();
  const isPeak = (hour >= 1 && hour < 4) || (hour >= 6 && hour < 10);
  return !isPeak;
}

export function getModelPricingProfile(
  model: string,
  timestamp?: string,
  provider?: string
): ModelPricingProfile | null {
  const normalized = model.trim().toLowerCase();
  for (const [key, profile] of Object.entries(MODEL_PRICING_CATALOG)) {
    if (key.toLowerCase() === normalized) {
      if (
        profile.modelKey === 'gemini-4-carbon' &&
        provider?.toLowerCase().includes('vertex')
      ) {
        return {
          ...profile,
          billedTier: {
            label: 'Google Vertex AI (95% cache off)',
            inputPerMillionUsd: 4.0,
            cachedInputPerMillionUsd: 0.2,
            outputPerMillionUsd: 20.0,
            notes: 'Exact Vertex AI rates logged per turn in JSONL ($4.00/$0.20/$20.00 per 1M)',
          },
          pricingBadge: 'Vertex ($4/$0.20/$20)',
          pricingStatusNote:
            'Transcript-logged Google Vertex AI rates ($4.00/$0.20/$20.00 per 1M) vs 2026 Standard API ($2.00/$0.10/$10.00 per 1M)',
        };
      }
      if (
        profile.modelKey === 'gemini-4-neon' &&
        provider?.toLowerCase().includes('vertex')
      ) {
        return {
          ...profile,
          billedTier: {
            label: 'Google Vertex AI (95% cache off)',
            inputPerMillionUsd: 3.0,
            cachedInputPerMillionUsd: 0.15,
            outputPerMillionUsd: 15.0,
            notes: 'Exact Vertex AI rates logged per turn in JSONL ($3.00/$0.15/$15.00 per 1M)',
          },
          pricingBadge: 'Vertex ($3/$0.15/$15)',
          pricingStatusNote:
            'Transcript-logged Google Vertex AI rates ($3.00/$0.15/$15.00 per 1M) vs 2026 Standard API ($2.00/$0.10/$10.00 per 1M)',
        };
      }
      if (
        profile.modelKey === 'deepseek-v4.1-flash' &&
        provider?.trim().toLowerCase() === 'deepseek'
      ) {
        return {
          ...profile,
          provider: 'DeepSeek',
          billedTier: {
            label: 'OpenCode Limited-Time Free Tier',
            inputPerMillionUsd: 0,
            cachedInputPerMillionUsd: 0,
            outputPerMillionUsd: 0,
            notes:
              'Billed $0.00 on OpenCode free tier (opencode/deepseek-v4.1-flash-free, Dec 2026; 200k context / 32k output cap)',
          },
          standardApiTier: {
            label: '2026 DeepSeek V4.1 Flash API - Peak (98% cache off)',
            inputPerMillionUsd: 0.3,
            cachedInputPerMillionUsd: 0.006,
            outputPerMillionUsd: 1.2,
          },
          comparisonTier: {
            label: '2026 DeepSeek V4.1 Flash API - Off-Peak (50% off)',
            inputPerMillionUsd: 0.15,
            cachedInputPerMillionUsd: 0.003,
            outputPerMillionUsd: 0.6,
          },
          pricingBadge: 'free (limited time)',
          pricingStatusNote:
            'Billed $0.00 via OpenCode limited-time free access (Dec 2026); canonical deepseek/deepseek-v4.1-flash API equivalent is $0.30/$0.006/$1.20 Peak ($0.15/$0.003/$0.60 Off-Peak)',
        };
      }
      if (
        profile.modelKey === 'deepseek-flash' &&
        profile.comparisonTier &&
        isDeepSeekOffPeakUtc(timestamp)
      ) {
        return {
          ...profile,
          billedTier: {
            ...profile.comparisonTier,
            label: '2026 DeepSeek Flash API - Off-Peak (98% cache off)',
            notes: 'Off-Peak window (outside Mon-Fri 01:00-04:00 & 06:00-10:00 UTC; 50% off Peak)',
          },
          standardApiTier: {
            ...profile.comparisonTier,
            label: '2026 DeepSeek Flash API - Off-Peak',
          },
          comparisonTier: {
            ...profile.standardApiTier,
            label: '2026 DeepSeek Flash API - Peak',
          },
          pricingBadge: 'off-peak (50% off)',
          pricingStatusNote:
            'Executed in DeepSeek Off-Peak UTC window (50% off Peak: $0.15/$0.003/$0.60 USD = ¥1.00/¥0.02/¥4.00 CNY per 1M)',
        };
      }
      if (
        profile.modelKey === 'deepseek-v4-flash' &&
        profile.comparisonTier &&
        !isDeepSeekOffPeakUtc(timestamp)
      ) {
        return {
          ...profile,
          billedTier: {
            ...profile.comparisonTier,
            label: '2026 DeepSeek Flash API - Peak (98% cache off)',
            notes: 'Peak window (Mon-Fri 01:00-04:00 & 06:00-10:00 UTC)',
          },
          standardApiTier: {
            ...profile.comparisonTier,
            label: '2026 DeepSeek Flash API - Peak',
          },
          comparisonTier: {
            ...profile.standardApiTier,
            label: '2026 DeepSeek Flash API - Off-Peak (50% off)',
          },
          pricingBadge: 'peak',
          pricingStatusNote:
            'Executed in DeepSeek Peak UTC window (Mon-Fri 01:00-04:00 & 06:00-10:00 UTC: $0.30/$0.006/$1.20 USD per 1M)',
        };
      }
      return profile;
    }
  }
  return null;
}

export function computeCostEconometrics(
  tokens: NumericTokenBag,
  model: string,
  recordedCostUsd: number,
  timestamp?: string,
  provider?: string
): ComputedCostMetrics {
  const profile = getModelPricingProfile(model, timestamp, provider);
  if (!profile) {
    return {
      profile: null,
      billedCostUsd: recordedCostUsd,
      standardApiCostUsd: recordedCostUsd,
      uncachedCounterfactualCostUsd: recordedCostUsd,
      cacheSavingsUsd: 0,
      cacheSavingsPct: 0,
      comparisonCostUsd: null,
      comparisonLabel: null,
    };
  }

  const billedCostUsd = Number(computeTierCostUsd(tokens, profile.billedTier).toFixed(4));
  const standardApiCostUsd = Number(
    computeTierCostUsd(tokens, profile.standardApiTier).toFixed(4)
  );
  const uncachedCounterfactualCostUsd = Number(
    computeUncachedCounterfactualUsd(tokens, profile.standardApiTier).toFixed(4)
  );
  const cacheSavingsUsd = Math.max(
    0,
    Number((uncachedCounterfactualCostUsd - standardApiCostUsd).toFixed(4))
  );
  const cacheSavingsPct =
    uncachedCounterfactualCostUsd > 0
      ? Number(((cacheSavingsUsd / uncachedCounterfactualCostUsd) * 100).toFixed(1))
      : 0;
  const comparisonCostUsd = profile.comparisonTier
    ? Number(computeTierCostUsd(tokens, profile.comparisonTier).toFixed(4))
    : null;

  return {
    profile,
    billedCostUsd,
    standardApiCostUsd,
    uncachedCounterfactualCostUsd,
    cacheSavingsUsd,
    cacheSavingsPct,
    comparisonCostUsd,
    comparisonLabel: profile.comparisonTier?.label ?? null,
  };
}
