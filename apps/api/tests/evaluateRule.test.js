import { describe, it, expect } from 'vitest';
import { evaluateRule } from '../src/evaluator/evaluateRule.js';

// A fixed "now" so every case is exact. evaluateRule never reads the clock itself.
const NOW = new Date('2026-01-01T12:00:00Z');
const secondsAgo = (s) => new Date(NOW.getTime() - s * 1000);

// Builds samples NEWEST FIRST, 10 seconds apart, the newest one `newestAgeSec` old.
function samples(values, { metric = 'heapUsedMB', newestAgeSec = 0 } = {}) {
  return values.map((value, i) => ({ ts: secondsAgo(newestAgeSec + i * 10), [metric]: value }));
}

const thresholdRule = {
  type: 'threshold',
  metric: 'heapUsedMB',
  operator: '>',
  threshold: 150,
  forSamples: 3,
};

const heartbeatRule = { type: 'heartbeat', maxSilenceSeconds: 30 };

const anIncident = { status: 'open' };

// Sensible defaults; each test overrides only what it is about.
function evaluate(input) {
  return evaluateRule({
    recentMetrics: [],
    lastSeenAt: NOW,
    now: NOW,
    openIncident: null,
    staleAfterSeconds: 60,
    ...input,
  });
}

describe('evaluateRule: threshold', () => {
  it('opens when the newest forSamples samples all breach', () => {
    const result = evaluate({ rule: thresholdRule, recentMetrics: samples([170, 190, 160]) });

    expect(result.action).toBe('open');
    expect(result.value).toBe(170); // newest sample
    expect(result.peakValue).toBe(190); // max over the breaching samples
    expect(result.message).toMatch(/heapUsedMB > 150/);
  });

  it('does nothing with fewer samples than forSamples', () => {
    const result = evaluate({ rule: thresholdRule, recentMetrics: samples([200, 200]) });

    expect(result.action).toBe('none');
  });

  it('does nothing when one of the newest samples does not breach', () => {
    const result = evaluate({ rule: thresholdRule, recentMetrics: samples([200, 140, 200]) });

    expect(result.action).toBe('none');
  });

  it('only looks at the newest forSamples samples', () => {
    const result = evaluate({ rule: thresholdRule, recentMetrics: samples([200, 200, 200, 100]) });

    expect(result.action).toBe('open');
  });

  it('does not open a second incident while one is already open', () => {
    const result = evaluate({
      rule: thresholdRule,
      recentMetrics: samples([200, 200, 200]),
      openIncident: anIncident,
    });

    expect(result.action).toBe('none');
  });

  it('closes the open incident when the metric recovers', () => {
    const result = evaluate({
      rule: thresholdRule,
      recentMetrics: samples([100, 200, 200]),
      openIncident: anIncident,
    });

    expect(result.action).toBe('close');
    expect(result.value).toBe(100);
  });

  it('does nothing when not breaching and nothing is open', () => {
    const result = evaluate({ rule: thresholdRule, recentMetrics: samples([100, 100, 100]) });

    expect(result.action).toBe('none');
  });

  it('does nothing when the newest sample is stale, even if it breached', () => {
    const result = evaluate({
      rule: thresholdRule,
      recentMetrics: samples([200, 200, 200], { newestAgeSec: 61 }),
    });

    expect(result.action).toBe('none');
  });

  it('leaves an open incident alone when the data is stale (heartbeat covers silence)', () => {
    const result = evaluate({
      rule: thresholdRule,
      recentMetrics: samples([100, 100, 100], { newestAgeSec: 61 }),
      openIncident: anIncident,
    });

    expect(result.action).toBe('none');
  });

  it('still evaluates when the newest sample is exactly staleAfterSeconds old', () => {
    const result = evaluate({
      rule: thresholdRule,
      recentMetrics: samples([200, 200, 200], { newestAgeSec: 60 }),
    });

    expect(result.action).toBe('open');
  });
});

describe('evaluateRule: operators', () => {
  // [operator, sample value, expected action] against threshold 150, forSamples 1
  const cases = [
    ['>', 151, 'open'],
    ['>', 150, 'none'],
    ['>=', 150, 'open'],
    ['>=', 149, 'none'],
    ['<', 149, 'open'],
    ['<', 150, 'none'],
    ['<=', 150, 'open'],
    ['<=', 151, 'none'],
  ];

  it.each(cases)('%s 150 with value %d -> %s', (operator, value, expected) => {
    const rule = { ...thresholdRule, operator, forSamples: 1 };
    const result = evaluate({ rule, recentMetrics: samples([value]) });

    expect(result.action).toBe(expected);
  });
});

describe('evaluateRule: heartbeat', () => {
  it('opens when silent longer than maxSilenceSeconds, value = seconds of silence', () => {
    const result = evaluate({ rule: heartbeatRule, lastSeenAt: secondsAgo(31) });

    expect(result.action).toBe('open');
    expect(result.value).toBe(31);
    expect(result.message).toMatch(/30/);
  });

  it('does nothing at exactly maxSilenceSeconds (must be MORE than the limit)', () => {
    const result = evaluate({ rule: heartbeatRule, lastSeenAt: secondsAgo(30) });

    expect(result.action).toBe('none');
  });

  it('does not open a second incident while still silent', () => {
    const result = evaluate({
      rule: heartbeatRule,
      lastSeenAt: secondsAgo(120),
      openIncident: anIncident,
    });

    expect(result.action).toBe('none');
  });

  it('closes the open incident when the service reports again', () => {
    const result = evaluate({
      rule: heartbeatRule,
      lastSeenAt: secondsAgo(5),
      openIncident: anIncident,
    });

    expect(result.action).toBe('close');
  });

  it('does nothing when the service has never reported', () => {
    const result = evaluate({ rule: heartbeatRule, lastSeenAt: null });

    expect(result.action).toBe('none');
  });
});

describe('evaluateRule: unknown rule type', () => {
  it('does nothing', () => {
    const result = evaluate({ rule: { type: 'mystery' }, openIncident: anIncident });

    expect(result.action).toBe('none');
  });
});
