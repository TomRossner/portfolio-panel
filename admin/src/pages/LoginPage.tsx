import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LockKeyhole } from 'lucide-react';
import { api, errorMessage } from '../api';

export default function LoginPage() {
  const qc = useQueryClient();
  const [password, setPassword] = useState('');
  const login = useMutation({
    mutationFn: () => api.login(password),
    onSuccess: () => qc.setQueryData(['me'], { authenticated: true }),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (password) login.mutate();
  };

  return (
    <div className="grid h-full place-items-center px-4">
      <form onSubmit={submit} className="card w-full max-w-sm p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 grid size-12 place-items-center rounded-full bg-accent/15 text-accent">
            <LockKeyhole className="size-6" />
          </div>
          <h1 className="text-xl font-bold">Portfolio Admin</h1>
          <p className="text-sm text-zinc-400">tomrossner.dev</p>
        </div>
        <label className="label" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          type="password"
          className="input"
          autoFocus
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {login.isError && <p className="mt-2 text-sm text-red-400">{errorMessage(login.error)}</p>}
        <button type="submit" className="btn-primary mt-5 w-full" disabled={!password || login.isPending}>
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
