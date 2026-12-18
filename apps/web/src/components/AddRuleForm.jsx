import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { rulesApi } from '../api/services.js';
import { METRICS, OPERATORS, buildRuleBody } from '../utils/rules.js';
import { FormField } from './FormField.jsx';

const INITIAL_FORM = {
  type: 'threshold',
  metric: 'heapUsedMB',
  operator: '>',
  threshold: '',
  forSamples: '3',
  maxSilenceSeconds: '60',
};

/** Adds a threshold or heartbeat rule. Only the chosen type's fields are shown and sent. */
export function AddRuleForm({ serviceId, onAdded, onCancel }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value });

  const createRule = useMutation({
    mutationFn: (body) => rulesApi.create(serviceId, body),
    onSuccess: onAdded,
  });
  const error = createRule.error;
  const fieldErrors = error?.fieldErrors?.() ?? {};

  function handleSubmit(event) {
    event.preventDefault();
    createRule.mutate(buildRuleBody(form));
  }

  return (
    <form className="subform" onSubmit={handleSubmit} noValidate>
      {error && (
        <p className="alert alert-error" role="alert">
          {error.message}
        </p>
      )}

      <FormField id="rule-type" label="Type">
        <select id="rule-type" value={form.type} onChange={set('type')}>
          <option value="threshold">Threshold: a metric crosses a value</option>
          <option value="heartbeat">Heartbeat: the service stops reporting</option>
        </select>
      </FormField>

      {form.type === 'threshold' ? (
        <div className="form-row">
          <FormField id="rule-metric" label="Metric" error={fieldErrors.metric}>
            <select id="rule-metric" value={form.metric} onChange={set('metric')}>
              {METRICS.map((metric) => (
                <option key={metric.value} value={metric.value}>
                  {metric.label}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="rule-operator" label="Condition" error={fieldErrors.operator}>
            <select id="rule-operator" value={form.operator} onChange={set('operator')}>
              {OPERATORS.map((operator) => (
                <option key={operator} value={operator}>
                  {operator}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="rule-threshold" label="Value" error={fieldErrors.threshold}>
            <input
              id="rule-threshold"
              type="number"
              step="any"
              value={form.threshold}
              onChange={set('threshold')}
              aria-invalid={Boolean(fieldErrors.threshold)}
              placeholder="150"
            />
          </FormField>
          <FormField
            id="rule-samples"
            label="For samples in a row"
            error={fieldErrors.forSamples}
            hint="1 to 20. One sample every 10 s."
          >
            <input
              id="rule-samples"
              type="number"
              min="1"
              max="20"
              value={form.forSamples}
              onChange={set('forSamples')}
              aria-invalid={Boolean(fieldErrors.forSamples)}
            />
          </FormField>
        </div>
      ) : (
        <FormField
          id="rule-silence"
          label="Alert after no data for (seconds)"
          error={fieldErrors.maxSilenceSeconds}
          hint="10 to 86400."
        >
          <input
            id="rule-silence"
            type="number"
            min="10"
            max="86400"
            value={form.maxSilenceSeconds}
            onChange={set('maxSilenceSeconds')}
            aria-invalid={Boolean(fieldErrors.maxSilenceSeconds)}
          />
        </FormField>
      )}

      <div className="form-actions">
        <button type="submit" className="button button-primary" disabled={createRule.isPending}>
          {createRule.isPending ? 'Adding…' : 'Add rule'}
        </button>
        <button type="button" className="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
