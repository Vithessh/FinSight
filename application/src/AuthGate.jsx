import { Fragment, useEffect, useState } from 'react';
import { supabase, supabaseConfigurationError, recoveryRequested, authCallbackFailed, confirmedRecoveryUser } from './lib/supabase';
import './AuthGate.css';

const redirectTo = () => window.location.origin + window.location.pathname;

export default function AuthGate({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [mode, setMode] = useState(() => recoveryRequested || confirmedRecoveryUser() ? 'recovery' : 'signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState(() => authCallbackFailed ? 'This sign-in or recovery link is invalid or expired. Request a new one.' : '');

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;
    let eventReceived = false;
    // Synchronous callback: avoid making another Supabase call while its auth lock is held.
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      eventReceived = true;
      setSession(nextSession);
      setLoading(false);
      if (event === 'PASSWORD_RECOVERY' || (nextSession && confirmedRecoveryUser() === nextSession.user.id)) {
        setMode('recovery');
        setPassword('');
        setError('');
      } else if (event === 'SIGNED_OUT') {
        setPassword('');
        setEmail('');
        setMode('signin');
      }
    });
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted || eventReceived) return;
      if (sessionError) setError('Unable to restore your session. Sign in again.');
      setSession(sessionError ? null : data.session);
      if (data.session && confirmedRecoveryUser() === data.session.user.id) setMode('recovery');
      setLoading(false);
    }).catch(() => {
      if (mounted && !eventReceived) {
        setError('Unable to restore your session. Sign in again.');
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  function changeMode(next) {
    setMode(next);
    setPassword('');
    setError('');
    setStatus('');
  }

  async function signOut() {
    if (!supabase || busy) return;
    setBusy(true);
    setError('');
    try {
      const { error: failure } = await supabase.auth.signOut();
      if (failure) throw failure;
      setSession(null);
      setEmail('');
      setPassword('');
      setMode('signin');
      setStatus('');
    } catch (failure) {
      setError(failure?.message || 'Could not sign out. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || !supabase) return;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      if (mode === 'signin') {
        const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (result.error) throw result.error;
      } else if (mode === 'signup') {
        const result = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { emailRedirectTo: redirectTo() },
        });
        if (result.error) throw result.error;
        if (!result.data.session) setStatus('If the address is eligible, a confirmation link will arrive by email. Check your inbox, then sign in.');
      } else if (mode === 'forgot') {
        const result = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirectTo() });
        if (result.error) throw result.error;
        setStatus('If an account exists for this address, a password reset link will arrive by email.');
      } else if (mode === 'recovery') {
        if (!session || confirmedRecoveryUser() !== session.user.id) throw new Error('This recovery link is no longer valid. Request a new password reset email.');
        const result = await supabase.auth.updateUser({ password });
        if (result.error) throw result.error;
        // Require ordinary sign-in with the new password after a recovery.
        const signedOut = await supabase.auth.signOut();
        if (signedOut.error) throw signedOut.error;
        setSession(null);
        setEmail('');
        setMode('signin');
        setStatus('Password updated. Sign in with your new password.');
      }
      setPassword('');
    } catch (failure) {
      setError(failure?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (session && !loading && mode !== 'recovery') {
    // Changing identity unmounts the previous account's entire application state.
    return (
      <Fragment key={session.user.id}>
        {error && <p className="auth-session-error" role="alert">{error}</p>}
        {children({ session, signOut })}
      </Fragment>
    );
  }

  const title = mode === 'signup' ? 'Create your account'
    : mode === 'forgot' ? 'Reset your password'
      : mode === 'recovery' ? 'Set a new password' : 'Welcome back';
  const buttonLabel = mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link'
    : mode === 'recovery' ? 'Update password' : 'Sign in';

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-brand"><span>F</span> FinSight</div>
        <h1>{loading ? 'Checking your session' : title}</h1>
        {supabaseConfigurationError ? <p role="alert">{supabaseConfigurationError}</p> : loading ? (
          <p role="status">One moment…</p>
        ) : (
          <>
            <p className="auth-subtitle">Your finances, in one private workspace.</p>
            {error && <div className="auth-message error" role="alert">{error}</div>}
            {status && <div className="auth-message success" role="status">{status}</div>}
            {mode === 'recovery' && (!session || confirmedRecoveryUser() !== session.user.id) ? (
              <>
                <p className="auth-message error" role="alert">This recovery link is no longer valid.</p>
                <button className="auth-button" onClick={session ? signOut : () => changeMode('forgot')}>{session ? 'Sign out and request a new link' : 'Request another reset link'}</button>
              </>
            ) : (
              <form onSubmit={submit}>
                {mode !== 'recovery' && <label htmlFor="auth-email">Email address
                  <input id="auth-email" type="email" autoComplete="email" value={email}
                    onChange={(event) => setEmail(event.target.value)} required disabled={busy} />
                </label>}
                {mode !== 'forgot' && <label htmlFor="auth-password">{mode === 'recovery' ? 'New password' : 'Password'}
                  <input id="auth-password" type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    minLength={mode === 'signin' ? undefined : 8} value={password}
                    onChange={(event) => setPassword(event.target.value)} required disabled={busy} />
                </label>}
                <button className="auth-button" type="submit" disabled={busy}>{busy ? 'Working…' : buttonLabel}</button>
              </form>
            )}
            <div className="auth-options">
              {mode === 'signin' ? <>
                <button disabled={busy} onClick={() => changeMode('forgot')}>Forgot password?</button>
                <button disabled={busy} onClick={() => changeMode('signup')}>Create an account</button>
              </> : mode === 'recovery' && session ? (
                <button disabled={busy} onClick={signOut}>Cancel and sign out</button>
              ) : <button disabled={busy} onClick={() => changeMode('signin')}>Back to sign in</button>}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
