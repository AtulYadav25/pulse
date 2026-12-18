import { useMutation } from '@tanstack/react-query';
import { Link, Navigate, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthContext.jsx';
import { AuthForm } from '../components/AuthForm.jsx';

export function LoginPage() {
  const { user, login } = useAuth();
  const location = useLocation();
  const loginMutation = useMutation({ mutationFn: login });

  // Already logged in (or just logged in): go where the user was headed, else the dashboard.
  if (user) return <Navigate to={location.state?.from ?? '/'} replace />;

  return (
    <AuthForm
      title="Log in to Pulse"
      submitLabel="Log in"
      onSubmit={loginMutation.mutate}
      isPending={loginMutation.isPending}
      error={loginMutation.error}
      footer={
        <>
          No account yet? <Link to="/register">Create one</Link>
        </>
      }
    />
  );
}
