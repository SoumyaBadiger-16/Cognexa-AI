import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { BrainCircuit } from 'lucide-react';
import { api } from '../api/client.js';
import { getApiErrorMessage } from '../api/client.js';
import { useAuthStore } from '../store/authStore.js';

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);
  const { register, handleSubmit, formState: { isSubmitting, errors }, setError } = useForm({
    defaultValues: { email: 'demo@neuroflow.ai', password: 'Password@123' }
  });
  const submit = async (values) => {
    try {
      const { data } = await api.post('/auth/login', {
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
      <div className="relative z-10 grid w-full max-w-5xl gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
        <div className="lg:pr-8">
          <div className="mb-4 inline-flex rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-sm font-medium text-teal-700">AI-powered workspace</div>
          <h1 className="text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">Welcome back to Cognexa AI</h1>
          <p className="mt-3 max-w-xl text-lg text-slate-600">Organize documents, automate insight-rich workflows, and keep momentum on every project.</p>
          <ul className="mt-6 space-y-3 text-sm text-slate-600">
            <li className="flex items-center gap-2"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-100 text-teal-700">✓</span>Zero-trust input &amp; PII guardrails</li>
            <li className="flex items-center gap-2"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-100 text-teal-700">✓</span>Sentence-level claim verification &amp; citations</li>
            <li className="flex items-center gap-2"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-100 text-teal-700">✓</span>40-item golden benchmark &amp; audit trace</li>
          </ul>
        </div>
        <form onSubmit={handleSubmit(submit)} className="card w-full max-w-md p-6 shadow-2xl shadow-slate-200/70">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-cyan-500 text-white shadow-lg shadow-teal-500/20">
              <BrainCircuit className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-semibold">Sign in</h2>
              <p className="text-sm text-slate-500">Continue to your workspace</p>
            </div>
          </div>
          <label className="mb-3 block text-sm font-medium">Email<input className="input mt-1" {...register('email', { required: true })} /></label>
          <label className="mb-4 block text-sm font-medium">Password<input type="password" className="input mt-1" {...register('password', { required: true })} /></label>
          {errors.root && <p className="mb-3 text-sm text-rose-600">{errors.root.message}</p>}
          <button disabled={isSubmitting} className="btn btn-primary w-full">Log in</button>
          <p className="mt-4 text-center text-sm text-slate-500">No account? <Link className="font-medium text-teal-700" to="/register">Register</Link></p>
        </form>
      </div>
    </main>
  );
}
