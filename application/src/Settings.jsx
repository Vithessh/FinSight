import { useState } from 'react';
import { User, Settings as SettingsIcon, ShieldCheck, Save, Lock } from 'lucide-react';
import { saveProfile, savePreferences } from './lib/data';
import { supabase } from './lib/supabase';
import './Settings.css';

function SettingsForm({ data, refresh, session }) {
  const [fullName, setFullName] = useState(data.profile?.full_name || '');
  const [phone, setPhone] = useState(data.profile?.phone || '');
  const [timezone, setTimezone] = useState(data.preferences?.timezone || 'Asia/Kolkata');
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const [resetError, setResetError] = useState('');
  const email = session.user.email || '';
  const uid = session.user.id;
  const initials = fullName.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((word) => word[0].toUpperCase()).join('') || email[0]?.toUpperCase() || 'U';

  async function handleSave(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setSaveMessage('');
    setSaveError('');
    let profileSaved = false;
    try {
      await saveProfile({ full_name: fullName.trim(), phone: phone.trim() }, uid);
      profileSaved = true;
      await savePreferences({ timezone }, uid);
      setFullName(fullName.trim());
      setPhone(phone.trim());
      setSaveMessage('Settings saved to your account.');
    } catch (error) {
      const detail = error?.message || 'Please try again.';
      setSaveError(profileSaved ? `Profile saved, but preferences were not confirmed: ${detail}` : `Settings could not be saved: ${detail}`);
    } finally {
      if (profileSaved) {
        try {
          await refresh?.();
        } catch {
          setSaveError((previous) => previous || 'Settings were saved, but the view could not refresh. Reload the page.');
        }
      }
      setSaving(false);
    }
  }

  async function resetPassword() {
    if (resetting || !email) return;
    setResetting(true);
    setResetMessage('');
    setResetError('');
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + window.location.pathname,
      });
      if (error) throw error;
      setResetMessage('Password reset link requested. Check your inbox.');
    } catch (error) {
      setResetError(error?.message || 'Could not request a password reset. Try again.');
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="settings-page">
      <div className="settings-heading">
        <h1>Settings</h1>
        <p>Manage your account preferences and security.</p>
      </div>
      <form onSubmit={handleSave}>
        <div className="settings-panel">
          <div className="settings-section-heading"><User size={20} /><h2>Profile Information</h2></div>
          <div className="profile-avatar" aria-hidden="true">{initials}</div>
          <div className="settings-form-grid">
            <div className="settings-field">
              <label htmlFor="settings-full-name">Full Name</label>
              <input id="settings-full-name" value={fullName} maxLength={120} autoComplete="name"
                disabled={saving} onChange={(event) => { setFullName(event.target.value); setSaveMessage(''); }} />
            </div>
            <div className="settings-field">
              <label htmlFor="settings-email">Sign-in Email Address</label>
              <input id="settings-email" type="email" value={email} readOnly autoComplete="email" />
            </div>
            <div className="settings-field">
              <label htmlFor="settings-phone">Phone Number</label>
              <input id="settings-phone" type="tel" value={phone} maxLength={40} autoComplete="tel"
                disabled={saving} onChange={(event) => { setPhone(event.target.value); setSaveMessage(''); }} />
            </div>
          </div>
        </div>
        <div className="settings-panel">
          <div className="settings-section-heading"><SettingsIcon size={20} /><h2>General Preferences</h2></div>
          <div className="settings-form-grid">
            <div className="settings-field">
              <label htmlFor="settings-currency">Currency</label>
              <input id="settings-currency" value="Indian Rupee (₹)" readOnly />
            </div>
            <div className="settings-field">
              <label htmlFor="settings-timezone">Timezone Preference</label>
              <select id="settings-timezone" value={timezone} disabled={saving}
                onChange={(event) => { setTimezone(event.target.value); setSaveMessage(''); }}>
                <option value="Asia/Kolkata">India Standard Time (IST)</option>
                <option value="UTC">Coordinated Universal Time (UTC)</option>
              </select>
            </div>
          </div>
          <p className="settings-helper">Transactions use calendar dates. Balances and amounts are recorded in INR only.</p>
        </div>
        <div className="settings-save-area">
          <button className="settings-save-button" type="submit" disabled={saving}>
            <Save size={17} /> {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
        {saveMessage && <p className="settings-feedback success" role="status">{saveMessage}</p>}
        {saveError && <p className="settings-feedback error" role="alert">{saveError}</p>}
      </form>
      <div className="settings-panel settings-security-panel">
        <div className="settings-section-heading"><ShieldCheck size={20} /><h2>Security</h2></div>
        <div className="settings-toggle-row">
          <div>
            <strong>Password</strong>
            <p>Request a secure reset link at your sign-in email address.</p>
          </div>
          <button type="button" className="settings-save-button" onClick={resetPassword} disabled={resetting || !email}>
            {resetting ? 'Sending…' : 'Reset password'}
          </button>
        </div>
        {resetMessage && <p className="settings-feedback success" role="status">{resetMessage}</p>}
        {resetError && <p className="settings-feedback error" role="alert">{resetError}</p>}
        <p className="settings-helper">Two-factor authentication setup is not available in this version.</p>
        <div className="security-info">
          <Lock size={18} />
          <span>Your records are scoped to your signed-in account. Never enter bank passwords or full card numbers here.</span>
        </div>
      </div>
    </div>
  );
}

export default function Settings({ data, refresh, session }) {
  return <SettingsForm key={session.user.id} data={data} refresh={refresh} session={session} />;
}
