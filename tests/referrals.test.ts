import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROVIDER_REFERRALS,
  getProviderReferral,
  normalizeProviderKey,
} from '../src/data/referrals.ts';

test('getProviderReferral normalizes casing, whitespace, and hyphens', () => {
  for (const variant of ['TeraRouter', 'Tera Router', 'terarouter', '  TERA-ROUTER  ', 'tera_router']) {
    const referral = getProviderReferral(variant);
    assert.ok(referral, `expected referral for ${JSON.stringify(variant)}`);
    assert.equal(referral.name, 'Tera Router');
    assert.equal(referral.url, 'https://app.terarouter.xyz/r/RIZAFAHMI');
  }

  for (const variant of ['AgentRouter', 'Agent Router', 'agentrouter', ' AGENT-ROUTER ']) {
    const referral = getProviderReferral(variant);
    assert.ok(referral, `expected referral for ${JSON.stringify(variant)}`);
    assert.equal(referral.name, 'AgentRouter');
    assert.equal(referral.url, 'https://agentrouter.org/register?aff=pWPV');
  }
});

test('PROVIDER_REFERRALS contains exactly the two active entries with exact URLs', () => {
  assert.deepEqual(Object.keys(PROVIDER_REFERRALS).sort(), ['agentrouter', 'terarouter']);
  assert.equal(PROVIDER_REFERRALS.agentrouter.url, 'https://agentrouter.org/register?aff=pWPV');
  assert.equal(PROVIDER_REFERRALS.terarouter.url, 'https://app.terarouter.xyz/r/RIZAFAHMI');
  for (const referral of Object.values(PROVIDER_REFERRALS)) {
    assert.ok(referral.name.length > 0);
    assert.ok(referral.description.length > 0);
    assert.ok(referral.url.startsWith('https://'));
  }
});

test('getProviderReferral returns undefined for non-matching and empty providers', () => {
  for (const provider of [undefined, '', '   ', 'DeepSeek', 'OpenAI', 'Meta', 'terarouterxyz', 'agent']) {
    assert.equal(getProviderReferral(provider), undefined, `expected undefined for ${JSON.stringify(provider)}`);
  }
  assert.equal(normalizeProviderKey(' Tera Router '), 'terarouter');
  assert.equal(normalizeProviderKey(undefined), '');
});
