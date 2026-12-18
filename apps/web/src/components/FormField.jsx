/**
 * A label, its input (children), and either the server's validation message or a hint.
 * The input should set aria-invalid itself, so screen readers know which field is wrong.
 */
export function FormField({ id, label, error, hint, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <p className="field-error">{error}</p>
      ) : (
        hint && <p className="field-hint">{hint}</p>
      )}
    </div>
  );
}
