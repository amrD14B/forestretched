import { useState, type FormEvent } from 'react';
import { supabase } from '../supabase';

export function AuthScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignup, setIsSignup] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      if (isSignup) {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        setMessage(
          data.session
            ? 'Account created successfully!'
            : 'Check your email to confirm your account.'
        );
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={handleSubmit} className="system-frame p-8 w-full max-w-md space-y-5">
        <div className="space-y-2">
          <h1 className="wordmark">
            <span className="w-top">Fore</span>
            <span className="w-bot">stretched</span>
          </h1>
          <p className="ticker" style={{ color: 'var(--accent)' }}>
            // {isSignup ? 'register new player' : 'player authentication'}
          </p>
        </div>

        <input
          type="email"
          required
          autoComplete="email"
          placeholder="Email address"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="input-field w-full"
        />
        <input
          type="password"
          required
          minLength={6}
          autoComplete={isSignup ? 'new-password' : 'current-password'}
          placeholder="Password (at least 6 characters)"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="input-field w-full"
        />

        {message && <p role="status" className="text-sm break-words opacity-80">{message}</p>}

        <button type="submit" disabled={loading} className="btn-primary w-full justify-center">
          {loading ? 'Please wait...' : isSignup ? 'Create Account' : 'Sign In'}
        </button>
        <button
          type="button"
          onClick={() => { setIsSignup((current) => !current); setMessage(''); }}
          className="btn-ghost w-full justify-center"
        >
          {isSignup ? 'Already have an account? Sign in' : 'New here? Create an account'}
        </button>
      </form>
    </main>
  );
}
