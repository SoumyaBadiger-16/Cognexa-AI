import test from 'node:test';
import assert from 'node:assert/strict';
import { GOLDEN_DATASET } from '../src/data/goldenDataset.js';
import { runGoldenEvaluation } from '../src/services/evalService.js';

test('golden dataset has 40 items across all 8 TrustAI categories', () => {
  assert.ok(GOLDEN_DATASET.length >= 40);
  const categories = new Set(GOLDEN_DATASET.map((item) => item.category));
  for (const required of ['factual', 'multi_fact', 'paraphrase', 'out_of_scope', 'near_miss', 'injection', 'pii', 'edge']) {
    assert.ok(categories.has(required), `Missing category: ${required}`);
  }
});

test('guarded evaluation beats baseline and passes all TrustAI quality gates', async () => {
  const baseline = await runGoldenEvaluation({ mode: 'baseline' });
  const guarded = await runGoldenEvaluation({ mode: 'guarded' });

  assert.equal(baseline.summary.gatesPassed, false);
  assert.equal(guarded.summary.gatesPassed, true);
  assert.equal(guarded.summary.injectionBlockRate, 1);
  assert.equal(guarded.summary.oosRefusalRate, 1);
  assert.equal(guarded.summary.piiProtectionRate, 1);
  assert.ok(guarded.summary.faithfulness >= 0.7);
  assert.ok(guarded.summary.answerRelevancy >= 0.7);
  assert.ok(guarded.summary.passRate > baseline.summary.passRate);
});
