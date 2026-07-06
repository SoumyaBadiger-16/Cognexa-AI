import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { BrainCircuit } from 'lucide-react';
import { api } from '../api/client.js';
import { getApiErrorMessage } from '../api/client.js';
import { useAuthStore } from '../store/authStore.js';

export function RegisterPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);
  const { register, handleSubmit, formState: { isSubmitting, errors }, setError } = useForm();
  const submit = async (values) => {
    try {
      const { data } = await api.post('/auth/register', {
        ...values,
        email: values.email.trim()
      });
      setSession(data);
      navigate('/');
    } catch (error) {
      setError('root', { message: getApiErrorMessage(error) });
    }
  };
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(20,184,166,0.2),_transparent_35%),linear-gradient(135deg,_#f8fffe_0%,_#f4f7fb_100%)] px-5 py-10">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -left-10 top-0 h-48 w-48 rounded-full bg-teal-200/40 blur-3xl"></div>
        <div className="absolute bottom-0 right-0 h-64 w-64 rounded-full bg-cyan-200/30 blur-3xl"></div>
      </div>
      <div className="relative z-10 w-full max-w-md">
        <form onSubmit={handleSubmit(submit)} className="card w-full p-6 shadow-2xl shadow-slate-200/70">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-cyan-500 text-white shadow-lg shadow-teal-500/20">
              <BrainCircuit className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-semibold">Create account</h1>
              <p className="text-sm text-slate-500">Start your next bright workflow</p>
            </div>
          </div>
          <label className="mb-3 block text-sm font-medium">Name<input className="input mt-1" {...register('name')} /></label>
          <label className="mb-3 block text-sm font-medium">Email<input className="input mt-1" {...register('email', { required: 'Email is required' })} /></label>
          {errors.email && <p className="-mt-2 mb-3 text-sm text-rose-600">{errors.email.message}</p>}
          <label className="mb-4 block text-sm font-medium">Password<input type="password" className="input mt-1" {...register('password', { required: 'Password is required', minLength: { value: 6, message: 'Password must be at least 6 characters' } })} /></label>
          {errors.password && <p className="-mt-3 mb-3 text-sm text-rose-600">{errors.password.message}</p>}
          {errors.root && <p className="mb-3 text-sm text-rose-600">{errors.root.message}</p>}
          <button disabled={isSubmitting} className="btn btn-primary w-full">Register</button>
          <p className="mt-4 text-center text-sm text-slate-500">Have an account? <Link className="font-medium text-teal-700" to="/login">Log in</Link></p>
        </form>
      </div>
    </main>
  );
}
