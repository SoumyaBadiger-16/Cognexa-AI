import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../store/authStore.js';

export function ProtectedRoute() {
  return useAuthStore((state) => state.token) ? <Outlet /> : <Navigate to="/login" replace />;
}
