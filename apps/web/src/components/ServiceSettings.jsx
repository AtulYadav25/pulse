import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { SERVICES_KEY, serviceKeys, servicesApi } from '../api/services.js';
import { FormField } from './FormField.jsx';
import { TokenNotice } from './TokenNotice.jsx';

/** Edit name and webhook, rotate the token, delete the service. */
export function ServiceSettings({ service }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  // Filled once from the service: polling must not overwrite what the user is typing.
  const [name, setName] = useState(service.name);
  const [webhookUrl, setWebhookUrl] = useState(service.webhookUrl ?? '');
  const [saved, setSaved] = useState(false);
  const [newToken, setNewToken] = useState(null); // shown once after a rotation

  const refreshService = () => {
    queryClient.invalidateQueries({ queryKey: serviceKeys.detail(service.id) });
    queryClient.invalidateQueries({ queryKey: SERVICES_KEY, exact: true }); // the dashboard list
  };

  const updateService = useMutation({
    mutationFn: () => servicesApi.update(service.id, { name, webhookUrl }),
    onSuccess: () => {
      setSaved(true);
      refreshService();
    },
  });

  const rotateToken = useMutation({
    mutationFn: () => servicesApi.rotateToken(service.id),
    onSuccess: ({ token }) => setNewToken(token),
  });

  const deleteService = useMutation({
    mutationFn: () => servicesApi.remove(service.id),
    onSuccess: () => {
      // Leave the page first, then drop its cached data, so nothing refetches a deleted service.
      navigate('/', { replace: true });
      queryClient.removeQueries({ queryKey: serviceKeys.detail(service.id) });
      queryClient.invalidateQueries({ queryKey: SERVICES_KEY, exact: true });
    },
  });

  const fieldErrors = updateService.error?.fieldErrors?.() ?? {};

  function handleSave(event) {
    event.preventDefault();
    setSaved(false);
    updateService.mutate();
  }

  function confirmRotate() {
    const ok = window.confirm(
      'Rotate the token?\nThe current token stops working immediately: the agent gets 401 until you put the new token in its PULSE_TOKEN and restart it.',
    );
    if (ok) rotateToken.mutate();
  }

  function confirmDelete() {
    const ok = window.confirm(
      `Delete "${service.name}" and all its metrics, rules and incidents?\nThis cannot be undone.`,
    );
    if (ok) deleteService.mutate();
  }

  return (
    <>
      <form onSubmit={handleSave} noValidate>
        {updateService.error && (
          <p className="alert alert-error" role="alert">
            {updateService.error.message}
          </p>
        )}
        <div className="form-row">
          <FormField id="edit-name" label="Name" error={fieldErrors.name}>
            <input
              id="edit-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(fieldErrors.name)}
              maxLength={100}
            />
          </FormField>
          <FormField
            id="edit-webhook"
            label="Webhook URL"
            error={fieldErrors.webhookUrl}
            hint="Leave empty to remove it."
          >
            <input
              id="edit-webhook"
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              aria-invalid={Boolean(fieldErrors.webhookUrl)}
              placeholder="https://hooks.slack.com/services/…"
            />
          </FormField>
        </div>
        <div className="form-actions">
          <button
            type="submit"
            className="button button-primary"
            disabled={updateService.isPending}
          >
            {updateService.isPending ? 'Saving…' : 'Save changes'}
          </button>
          {saved && <span className="saved">Saved</span>}
        </div>
      </form>

      <hr />

      {newToken ? (
        <TokenNotice serviceName={service.name} token={newToken} onDone={() => setNewToken(null)} />
      ) : (
        <div className="danger-row">
          <div>
            <strong>Rotate token</strong>
            <p className="muted">
              Current token starts with <span className="mono">{service.tokenPrefix}</span>. Use
              this if the token leaked or was lost.
            </p>
          </div>
          <button
            type="button"
            className="button"
            onClick={confirmRotate}
            disabled={rotateToken.isPending}
          >
            {rotateToken.isPending ? 'Rotating…' : 'Rotate token'}
          </button>
        </div>
      )}
      {rotateToken.error && <p className="field-error">{rotateToken.error.message}</p>}

      <div className="danger-row">
        <div>
          <strong>Delete service</strong>
          <p className="muted">Removes it with all its metrics, rules and incidents.</p>
        </div>
        <button
          type="button"
          className="button button-danger"
          onClick={confirmDelete}
          disabled={deleteService.isPending}
        >
          {deleteService.isPending ? 'Deleting…' : 'Delete service'}
        </button>
      </div>
      {deleteService.error && <p className="field-error">{deleteService.error.message}</p>}
    </>
  );
}
