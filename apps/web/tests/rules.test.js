import { describe, it, expect } from 'vitest';
import { buildRuleBody, describeRule } from '../src/utils/rules.js';

const form = {
  type: 'threshold',
  metric: 'heapUsedMB',
  operator: '>',
  threshold: '150',
  forSamples: '3',
  maxSilenceSeconds: '60',
};

describe('buildRuleBody', () => {
  it('sends only the threshold fields, as numbers', () => {
    expect(buildRuleBody(form)).toEqual({
      type: 'threshold',
      metric: 'heapUsedMB',
      operator: '>',
      threshold: 150,
      forSamples: 3,
    });
  });

  it('sends only maxSilenceSeconds for a heartbeat rule', () => {
    expect(buildRuleBody({ ...form, type: 'heartbeat' })).toEqual({
      type: 'heartbeat',
      maxSilenceSeconds: 60,
    });
  });

  it('leaves an empty number out, so the API reports it as required', () => {
    const body = buildRuleBody({ ...form, threshold: '  ' });
    expect(body.threshold).toBeUndefined();
    expect(JSON.parse(JSON.stringify(body))).not.toHaveProperty('threshold');
  });

  it('keeps decimals and negative values for thresholds', () => {
    expect(buildRuleBody({ ...form, threshold: '0.75' }).threshold).toBe(0.75);
    expect(buildRuleBody({ ...form, threshold: '-1' }).threshold).toBe(-1);
  });
});

describe('describeRule', () => {
  it('words rules exactly like the API alerts do', () => {
    expect(describeRule(buildRuleBody(form))).toBe('heapUsedMB > 150 for 3 samples');
    expect(describeRule({ type: 'heartbeat', maxSilenceSeconds: 30 })).toBe(
      'no data for more than 30s',
    );
  });
});
