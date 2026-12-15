import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, UNAUTHORIZED_EVENT } from './api';
import Layout from './components/Layout';
import Spinner from './components/Spinner';
import AboutPage from './pages/AboutPage';
import LoginPage from './pages/LoginPage';
import ProjectsPage from './pages/ProjectsPage';
import TechnologiesPage from './pages/TechnologiesPage';

// pdf.js is large; only load it when the Resume page is opened.
const ResumePage = lazy(() => import('./pages/ResumePage'));

export default function App() {
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: api.me, staleTime: Infinity });

  useEffect(() => {
    const onUnauthorized = () => qc.setQueryData(['me'], { authenticated: false });
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [qc]);

  if (me.isPending) {
    return (
      <div className="grid h-full place-items-center">
        <Spinner />
      </div>
    );
  }
  if (me.isError) {
    return (
      <div className="grid h-full place-items-center text-zinc-400">
        <div className="text-center">
          <p className="mb-3">Can't reach the content API.</p>
          <button className="btn-primary" onClick={() => me.refetch()}>
            Retry
          </button>
        </div>
      </div>
    );
  }
  if (!me.data.authenticated) return <LoginPage />;

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/projects" replace />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/technologies" element={<TechnologiesPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route
          path="/resume"
          element={
            <Suspense fallback={<Spinner className="mt-20" />}>
              <ResumePage />
            </Suspense>
          }
        />
        <Route path="*" element={<Navigate to="/projects" replace />} />
      </Route>
    </Routes>
  );
}
