
import { useState } from 'react';

import {
  User,
  Settings as SettingsIcon,
  Bell,
  ShieldCheck,
  Save,
  Lock
} from 'lucide-react';

import './Settings.css';

const defaultSettings = {
  fullName: 'John Doe',
  email: 'john@example.com',
  phone: '+91 98765 43210',
  role: 'Administrator',
  currency: 'INR',
  language: 'English',
  timezone: 'Asia/Kolkata',
  emailNotifications: true,
  appNotifications: true,
  twoFactor: false
};

function getSavedSettings() {
  try {
    const saved = localStorage.getItem('finsight-settings');

    return saved
      ? { ...defaultSettings, ...JSON.parse(saved) }
      : defaultSettings;
  } catch {
    return defaultSettings;
  }
}

function Settings() {
  const [settings, setSettings] = useState(getSavedSettings);
  const [saveMessage, setSaveMessage] = useState('');

  const updateSetting = (field, value) => {
    setSettings((previous) => ({
      ...previous,
      [field]: value
    }));

    setSaveMessage('');
  };

  const handleSave = () => {
    try {
      localStorage.setItem(
        'finsight-settings',
        JSON.stringify(settings)
      );

      setSaveMessage('Settings saved successfully!');
    } catch {
      setSaveMessage('Unable to save settings. Please try again.');
    }
  };

  return (
    <div className="settings-page">

      <div className="settings-heading">
        <h1>Settings</h1>
        <p>Manage your account preferences and security.</p>
      </div>

      {/* Profile Section */}
      <div className="settings-panel">

        <div className="settings-section-heading">
          <User size={20} />
          <h2>Profile Information</h2>
        </div>

        <div className="profile-avatar">
          {settings.fullName
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((word) => word[0].toUpperCase())
            .join('')}
        </div>

        <div className="settings-form-grid">

          <div className="settings-field">
            <label>Full Name</label>
            <input
              value={settings.fullName}
              onChange={(event) =>
                updateSetting('fullName', event.target.value)
              }
            />
          </div>

          <div className="settings-field">
            <label>Email Address</label>
            <input
              type="email"
              value={settings.email}
              onChange={(event) =>
                updateSetting('email', event.target.value)
              }
            />
          </div>

          <div className="settings-field">
            <label>Phone Number</label>
            <input
              value={settings.phone}
              onChange={(event) =>
                updateSetting('phone', event.target.value)
              }
            />
          </div>

          <div className="settings-field">
            <label>Role</label>
            <input
              value={settings.role}
              onChange={(event) =>
                updateSetting('role', event.target.value)
              }
            />
          </div>

        </div>
      </div>

      {/* General Preferences */}
      <div className="settings-panel">

        <div className="settings-section-heading">
          <SettingsIcon size={20} />
          <h2>General Preferences</h2>
        </div>

        <div className="settings-form-grid">

          <div className="settings-field">
            <label>Currency</label>
            <select
              value={settings.currency}
              onChange={(event) =>
                updateSetting('currency', event.target.value)
              }
            >
              <option value="INR">Indian Rupee (₹)</option>
              <option value="USD">US Dollar ($)</option>
              <option value="EUR">Euro (€)</option>
            </select>
          </div>

          <div className="settings-field">
            <label>Language</label>
            <select
              value={settings.language}
              onChange={(event) =>
                updateSetting('language', event.target.value)
              }
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Telugu">Telugu</option>
            </select>
          </div>

          <div className="settings-field">
            <label>Timezone</label>
            <select
              value={settings.timezone}
              onChange={(event) =>
                updateSetting('timezone', event.target.value)
              }
            >
              <option value="Asia/Kolkata">
                India Standard Time (IST)
              </option>
              <option value="UTC">
                Coordinated Universal Time (UTC)
              </option>
            </select>
          </div>

        </div>
      </div>

      {/* Notifications */}
      <div className="settings-panel">

        <div className="settings-section-heading">
          <Bell size={20} />
          <h2>Notifications</h2>
        </div>

        <div className="settings-toggle-row">
          <div>
            <strong>Email Notifications</strong>
            <p>Receive financial updates through email.</p>
          </div>

          <input
            type="checkbox"
            checked={settings.emailNotifications}
            onChange={(event) =>
              updateSetting('emailNotifications', event.target.checked)
            }
          />
        </div>

        <div className="settings-toggle-row">
          <div>
            <strong>Application Notifications</strong>
            <p>Receive alerts inside the application.</p>
          </div>

          <input
            type="checkbox"
            checked={settings.appNotifications}
            onChange={(event) =>
              updateSetting('appNotifications', event.target.checked)
            }
          />
        </div>

      </div>

      {/* Security */}
      <div className="settings-panel">

        <div className="settings-section-heading">
          <ShieldCheck size={20} />
          <h2>Security</h2>
        </div>

        <div className="settings-toggle-row">
          <div>
            <strong>Two-Factor Authentication</strong>
            <p>Add an extra layer of account protection.</p>
          </div>

          <input
            type="checkbox"
            checked={settings.twoFactor}
            onChange={(event) =>
              updateSetting('twoFactor', event.target.checked)
            }
          />
        </div>

        <div className="security-info">
          <Lock size={18} />
          <span>
            Password management is available in account security.
          </span>
        </div>

      </div>

      {/* Save Settings */}
      <div className="settings-save-area">

        <button
          className="settings-save-button"
          onClick={handleSave}
        >
          <Save size={17} />
          Save Changes
        </button>

        {saveMessage && (
          <p role="status">{saveMessage}</p>
        )}

      </div>

      <p className="settings-demo-note">
        Demonstration settings — changes are stored locally in this browser
        and are not connected to a real account.
      </p>

    </div>
  );
}

export default Settings;
