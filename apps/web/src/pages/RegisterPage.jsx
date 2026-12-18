import { useMutation } from '@tanstack/react-query';
import { Link, Navigate } from 'react-router';
import { useAuth } from '../auth/AuthContext.jsx';
import { AuthForm } from '../components/AuthForm.jsx';

export function RegisterPage() {
  const { user, register } = useAuth();
  const registerMutation = useMutation({ mutationFn: register });

  // Registering also logs in, so the user lands on the dashboard.
  if (user) return <Navigate to="/" replace />;

  return (
    <AuthForm
      title="Create your Pulse account"
      submitLabel="Create account"
      onSubmit={registerMutation.mutate}
      isPending={registerMutation.isPending}
      error={registerMutation.error}
      passwordHint="At least 8 characters."
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    />
  );
}
