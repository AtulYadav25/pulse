import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { SERVICES_KEY, servicesApi } from '../api/services.js';
import { FormField } from './FormField.jsx';

/** Creates a service. onCreated({ service, token }) receives the one-time token. */
export function AddServiceForm({ onCreated, onCancel }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');

  const createService = useMutation({
    mutationFn: servicesApi.create,
    onSuccess: (result) => {
      // Refresh the list now instead of waiting up to 5 seconds for the next poll.
      queryClient.invalidateQueries({ queryKey: SERVICES_KEY });
      onCreated(result);
    },
  });
  const error = createService.error;
  const fieldErrors = error?.fieldErrors?.() ?? {};

  function handleSubmit(event) {
    event.preventDefault();
    createService.mutate({ name, webhookUrl });
  }

  return (
    <form className="card add-service" onSubmit={handleSubmit} noValidate>
      <h2>Add a service</h2>
      {error && (
        <p className="alert alert-error" role="alert">
          {error.message}
        </p>
      )}

      <FormField id="service-name" label="Name" error={fieldErrors.name}>
        <input
          id="service-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={Boolean(fieldErrors.name)}
          placeholder="checkout-api"
          maxLength={100}
          required
          autoFocus
        />
      </FormField>

      <FormField
        id="service-webhook"
        label="Webhook URL (optional)"
        error={fieldErrors.webhookUrl}
        hint="Pulse POSTs an alert here when an incident opens or resolves (e.g. a Slack or Discord webhook)."
      >
        <input
          id="service-webhook"
          type="url"
          value={webhookUrl}
          onChange={(e) => setWebhookUrl(e.target.value)}
          aria-invalid={Boolean(fieldErrors.webhookUrl)}
          placeholder="https://hooks.slack.com/services/…"
        />
      </FormField>

      <div className="form-actions">
        <button type="submit" className="button button-primary" disabled={createService.isPending}>
          {createService.isPending ? 'Creating…' : 'Create service'}
        </button>
        <button type="button" className="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
