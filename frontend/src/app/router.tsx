import { lazy, Suspense } from 'react';
import { createBrowserRouter } from 'react-router';
import { AppShell } from './AppShell';
import { ErrorBoundary } from '../shared/ui/ErrorBoundary';
import { LoadingState } from '../shared/ui/StatePanel';

const Overview = lazy(() => import('../routes/Overview'));
const Equipment = lazy(() => import('../routes/Equipment'));
const Students = lazy(() => import('../routes/Students'));
const Loans = lazy(() => import('../routes/Loans'));
const SignIn = lazy(() => import('../routes/SignIn'));
const NotFound = lazy(() => import('../routes/NotFound'));
const page = (Component: React.LazyExoticComponent<React.ComponentType>) => <ErrorBoundary><Suspense fallback={<LoadingState label="Loading page" />}><Component /></Suspense></ErrorBoundary>;

export const router = createBrowserRouter([{ path: '/', element: <AppShell />, children: [
  { index: true, element: page(Overview) },
  { path: 'overview', element: page(Overview) },
  { path: 'equipment', element: page(Equipment) },
  { path: 'students', element: page(Students) },
  { path: 'loans', element: page(Loans) },
  { path: 'signin', element: page(SignIn) },
  { path: '*', element: page(NotFound) }
] }]);
