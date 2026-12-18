import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { rulesApi, serviceKeys } from '../api/services.js';
import { useRules } from '../hooks/useServiceDetail.js';
import { describeRule } from '../utils/rules.js';
import { AddRuleForm } from './AddRuleForm.jsx';
import { QueryError } from './QueryError.jsx';

/** The service's rules: add, enable/disable and delete. */
export function RulesSection({ serviceId }) {
  const rules = useRules(serviceId);
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);

  // A rule change can open or resolve incidents and change the status: refresh all of it.
  const refresh = () => queryClient.invalidateQueries({ queryKey: serviceKeys.detail(serviceId) });

  const toggleRule = useMutation({
    mutationFn: (rule) => rulesApi.update(rule.id, { enabled: !rule.enabled }),
    onSuccess: refresh,
  });
  const deleteRule = useMutation({
    mutationFn: (rule) => rulesApi.remove(rule.id),
    onSuccess: refresh,
  });
  const changeError = toggleRule.error ?? deleteRule.error;

  function confirmDelete(rule) {
    const ok = window.confirm(
      `Delete the rule "${describeRule(rule)}"?\nIf it has an open incident, it is resolved on the next check.`,
    );
    if (ok) deleteRule.mutate(rule);
  }

  let list;
  if (rules.isPending) list = <p className="muted">Loading rules…</p>;
  else if (rules.isError && !rules.data) list = <QueryError what="rules" query={rules} />;
  else if (rules.data.length === 0) {
    list = (
      <p className="muted">
        No rules yet, so nothing can alert. Add a heartbeat rule to know when the service stops
        reporting.
      </p>
    );
  } else {
    list = (
      <ul className="rule-list">
        {rules.data.map((rule) => (
          <li key={rule.id} className={rule.enabled ? '' : 'rule-disabled'}>
            <span className="rule-type">{rule.type}</span>
            <span className="mono rule-text">{describeRule(rule)}</span>
            <label className="toggle">
              <input
                type="checkbox"
                checked={rule.enabled}
                onChange={() => toggleRule.mutate(rule)}
                disabled={toggleRule.isPending}
              />
              Enabled
            </label>
            <button
              type="button"
              className="button button-small button-danger"
              onClick={() => confirmDelete(rule)}
              disabled={deleteRule.isPending}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      {changeError && (
        <p className="alert alert-error" role="alert">
          Could not change the rule: {changeError.message}
        </p>
      )}
      {list}
      {adding ? (
        <AddRuleForm
          serviceId={serviceId}
          onCancel={() => setAdding(false)}
          onAdded={() => {
            setAdding(false);
            refresh();
          }}
        />
      ) : (
        <button type="button" className="button" onClick={() => setAdding(true)}>
          Add rule
        </button>
      )}
    </>
  );
}
