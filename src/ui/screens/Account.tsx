import { useEffect, useState, type FormEvent } from 'react';
import { cloudConfigured, currentUser, requestPasswordReset, signIn, signOut, signUp, updatePassword } from '../../cloud/cloud';
import { syncLeague } from '../../cloud/sync';
import { href, navigate } from '../router';
import { ArenaScene } from '../ArenaScene';

/** `step`: "reset" after opening a password reset link (signed in, choose a new password), "reset-expired" when the link did not work. */
export function Account({ step }: { step?: string }) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>(step === 'reset-expired' ? 'forgot' : 'signin');
  const [password2, setPassword2] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'ok' } | null>(
    step === 'reset-expired' ? { tone: 'error', text: 'That reset link has expired or was already used. Ask for a new one below.' } : null,
  );
  const [userEmail, setUserEmail] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    void currentUser().then((u) => setUserEmail(u?.email ?? null));
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      if (mode === 'forgot') {
        await requestPasswordReset(email.trim());
        setMessage({ tone: 'ok', text: `If ${email.trim()} has an account, a reset link is on its way. Open it on this device, then choose a new password.` });
        return;
      }
      if (mode === 'signup') {
        const mustConfirm = await signUp(email.trim(), password);
        if (mustConfirm) {
          setMessage({ tone: 'ok', text: 'Account created. Open the confirmation link we emailed you, then come back here and sign in.' });
          setMode('signin');
          return;
        }
      } else {
        await signIn(email.trim(), password);
      }
      setMessage({ tone: 'ok', text: 'Signed in. Downloading the NBA league…' });
      const result = await syncLeague();
      if (result.status === 'error') setMessage({ tone: 'error', text: `Signed in, but the league could not be downloaded: ${result.message}` });
      else navigate();
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Something went wrong.' });
    } finally {
      setBusy(false);
    }
  };

  if (!cloudConfigured()) {
    return (
      <div className="wizard">
        <a className="back-link" href={href()}>
          ← Main menu
        </a>
        <h1>Account</h1>
        <p className="muted">Online features are not set up in this version of the game yet.</p>
      </div>
    );
  }

  const title = userEmail ? (step === 'reset' ? 'New password' : 'Your account') : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Reset password';
  return (
    <ArenaScene>
      <div className="gate">
        <a className="gate-back" href={href()}>
          ← Main menu
        </a>
        <header className="jumbotron">
          <span className="jumbo-kicker">NBA Manager · Front office</span>
          <h1 className="jumbo-title">{title}</h1>
          <span className="jumbo-ticker">
            <b>LIVE</b> Real rosters · contracts · official headshots · cloud saves
          </span>
        </header>
        <div className="gate-body">
        {userEmail && step === 'reset' ? (
          <form
            className="card pass"
            onSubmit={(e) => {
              e.preventDefault();
              if (password !== password2) return setMessage({ tone: 'error', text: 'The two passwords do not match.' });
              setBusy(true);
              setMessage(null);
              void updatePassword(password)
                .then(async () => {
                  setMessage({ tone: 'ok', text: 'Password changed. You are signed in. Downloading the NBA league…' });
                  await syncLeague();
                  navigate();
                })
                .catch((err: unknown) => setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Could not change the password.' }))
                .finally(() => setBusy(false));
            }}
          >
            <p style={{ marginBottom: 16 }}>
              Choose a new password for <strong>{userEmail}</strong>.
            </p>
            <label className="field" htmlFor="new-password">
              <span>New password</span>
              <input id="new-password" className="input" type="password" autoComplete="new-password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <label className="field" htmlFor="new-password-2">
              <span>Repeat it</span>
              <input id="new-password-2" className="input" type="password" autoComplete="new-password" minLength={6} required value={password2} onChange={(e) => setPassword2(e.target.value)} />
            </label>
            <button className="btn btn-primary btn-lg" type="submit" disabled={busy}>
              {busy ? 'Please wait…' : 'Save new password'}
            </button>
          </form>
        ) : userEmail ? (
          <div className="card pass">
            <p>
              Signed in as <strong>{userEmail}</strong>. The NBA league updates automatically when you open the game.
            </p>
            <div className="row-actions">
              <button
                className="btn"
                type="button"
                onClick={() => {
                  void signOut().then(() => setUserEmail(null));
                }}
              >
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <form className="card pass" onSubmit={(e) => void submit(e)}>
            <p className="muted" style={{ marginBottom: 16 }}>
              {mode === 'forgot'
                ? "Enter your account's email. We will send you a link that brings you back here to choose a new password."
                : 'Sign in to download the current NBA league with rosters, contracts and player photos. Your careers stay on this device.'}
            </p>
            <label className="field" htmlFor="email">
              <span>Email</span>
              <input id="email" className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            {mode !== 'forgot' && (
              <label className="field" htmlFor="password">
                <span>Password</span>
                <input
                  id="password"
                  className="input"
                  type="password"
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  minLength={6}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
            )}
            <button className="btn btn-primary btn-lg" type="submit" disabled={busy}>
              {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Email me a reset link'}
            </button>
            {mode === 'signin' && (
              <button className="btn btn-ghost" type="button" style={{ marginTop: 12 }} onClick={() => { setMode('forgot'); setMessage(null); }}>
                Forgot password?
              </button>
            )}
            <button className="btn btn-ghost" type="button" style={{ marginTop: 12 }} onClick={() => { setMode(mode === 'signup' ? 'signin' : mode === 'forgot' ? 'signin' : 'signup'); setMessage(null); }}>
              {mode === 'signin' ? 'New here? Create an account' : 'Have an account? Sign in'}
            </button>
          </form>
        )}
        {message && <p className={`gate-msg ${message.tone === 'error' ? 'bad' : 'good'}`}>{message.text}</p>}
          {!userEmail && (
            <ul className="gate-perks">
              <li><span>🏀</span>Every NBA team and player</li>
              <li><span>📝</span>Real contracts and cap sheets</li>
              <li><span>☁️</span>Careers on phone and computer</li>
            </ul>
          )}
        </div>
      </div>
    </ArenaScene>
  );
}
