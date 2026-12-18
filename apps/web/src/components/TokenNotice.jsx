import { useState } from 'react';

/**
 * Shows a new service token ONCE: the API stores only its hash, so it can never be shown again.
 * The user dismisses it with "I have saved the token".
 */
export function TokenNotice({ serviceName, token, onDone }) {
  const [copyState, setCopyState] = useState('idle'); // idle | copied | failed

  async function copy() {
    try {
      // The clipboard API exists only on https or localhost; elsewhere this throws.
      await navigator.clipboard.writeText(token);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  }

  return (
    <div className="card token-notice" role="status">
      <h2>Service “{serviceName}” created</h2>
      <p>
        <strong>Copy this token now. You will not see it again.</strong> Set it as{' '}
        <code>PULSE_TOKEN</code> in the app you want to monitor. If you lose it, rotate the token on
        the service page.
      </p>

      <div className="token-row">
        <input
          className="mono"
          readOnly
          value={token}
          aria-label="Service token"
          onFocus={(e) => e.target.select()}
        />
        <button type="button" className="button" onClick={copy}>
          {copyState === 'copied' ? 'Copied' : 'Copy'}
        </button>
      </div>
      {copyState === 'failed' && (
        <p className="field-error">
          This browser blocked copying. Click the token and press Ctrl+C (Cmd+C on a Mac).
        </p>
      )}

      <button type="button" className="button button-primary" onClick={onDone}>
        I have saved the token
      </button>
    </div>
  );
}
