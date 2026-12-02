import React from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { AppLayout } from './components/AppLayout.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { WorkspacesPage } from './pages/WorkspacesPage.jsx';
import { WorkspaceDetailPage } from './pages/WorkspaceDetailPage.jsx';
import { RunDetailPage } from './pages/RunDetailPage.jsx';
import { TrustCenterPage } from './pages/TrustCenterPage.jsx';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  {
    element: <ProtectedRoute />,
    children: [{
      element: <AppLayout />,
      children: [
        { path: '/', element: <DashboardPage /> },
        { path: '/workspaces', element: <WorkspacesPage /> },
        { path: '/workspaces/:workspaceId', element: <WorkspaceDetailPage /> },
        { path: '/runs/:runId', element: <RunDetailPage /> },
        { path: '/trust', element: <TrustCenterPage /> }
      ]
    }]
  }
]);
