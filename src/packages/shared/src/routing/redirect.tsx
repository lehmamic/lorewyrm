import { Navigate, useLocation } from 'react-router';

export function Redirect({ to }: { to: string }) {
  const { search, hash } = useLocation();

  return <Navigate to={{ pathname: to, search, hash }} replace />;
}
