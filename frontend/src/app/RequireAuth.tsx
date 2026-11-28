import { useSyncExternalStore } from 'react';
import { Navigate, useLocation } from 'react-router';
import { auth } from '../shared/api/auth';

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const signedIn = useSyncExternalStore(auth.subscribe, auth.signedIn, () => false);
  const location = useLocation();
  if (!signedIn) return <Navigate replace to="/signin" state={{ from: `${location.pathname}${location.search}` }} />;
  return <>{children}</>;
}
