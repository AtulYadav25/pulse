import { useState } from 'react';
import { FormField } from './FormField.jsx';
import { BrandMark } from './Layout.jsx';

/**
 * Email + password form shared by the login and register pages.
 * The page owns the request (a TanStack mutation) and passes in its state:
 *   onSubmit({ email, password }), isPending, and error (an ApiError or null).
 * The error's message is shown above the form, its validation messages under each field.
 */
export function AuthForm({ title, submitLabel, onSubmit, isPending, error, passwordHint, footer }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit({ email, password });
  }

  const fieldErrors = error?.fieldErrors?.() ?? {};

  return (
    <main className="auth-page">
      <form className="card auth-card" onSubmit={handleSubmit} noValidate>
        <div className="auth-brand">
          <BrandMark /> Pulse
        </div>
        <h1>{title}</h1>

        {error && (
          <p className="alert alert-error" role="alert">
            {error.message}
          </p>
        )}

        <FormField id="email" label="Email" error={fieldErrors.email}>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            required
          />
        </FormField>

        <FormField id="password" label="Password" error={fieldErrors.password} hint={passwordHint}>
          <input
            id="password"
            type="password"
            autoComplete={passwordHint ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(fieldErrors.password)}
            required
          />
        </FormField>

        <button type="submit" className="button button-primary" disabled={isPending}>
          {isPending ? 'Please wait…' : submitLabel}
        </button>

        <p className="auth-footer">{footer}</p>
      </form>
    </main>
  );
}
