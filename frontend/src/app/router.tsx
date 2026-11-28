import { lazy, Suspense } from 'react';
import { createBrowserRouter } from 'react-router';
import { AppShell } from './AppShell';
import { ErrorBoundary } from '../shared/ui/ErrorBoundary';
import { LoadingState } from '../shared/ui/StatePanel';
import { RequireAuth } from './RequireAuth';

const Overview = lazy(() => import('../routes/Overview'));
const Equipment = lazy(() => import('../routes/Equipment'));
const Students = lazy(() => import('../routes/Students'));
const Loans = lazy(() => import('../routes/Loans'));
const SignIn = lazy(() => import('../routes/SignIn'));
const NotFound = lazy(() => import('../routes/NotFound'));
const page = (Component: React.LazyExoticComponent<React.ComponentType>, route: string) => <ErrorBoundary key={route}><Suspense fallback={<LoadingState label="Loading page" />}><Component /></Suspense></ErrorBoundary>;

export const router = createBrowserRouter([{ path: '/', element: <RequireAuth><AppShell /></RequireAuth>, children: [
  { index: true, element: page(Overview, 'index') },
  { path: 'overview', element: page(Overview, 'overview') },
  { path: 'equipment', element: page(Equipment, 'equipment') },
  { path: 'students', element: page(Students, 'students') },
  { path: 'loans', element: page(Loans, 'loans') },
  { path: '*', element: page(NotFound, 'not-found') }
] }, { path: '/signin', element: page(SignIn, 'signin') }]);
