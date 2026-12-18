/** "Could not load X: <reason>" with a Try again button, for a query that has no data yet. */
export function QueryError({ what, query }) {
  return (
    <div className="alert alert-error" role="alert">
      Could not load {what}: {query.error.message}{' '}
      <button type="button" className="button button-small" onClick={() => query.refetch()}>
        Try again
      </button>
    </div>
  );
}
