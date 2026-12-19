import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Camera,
  Lock,
  LogOut,
  Palette,
  Shield,
  User,
  UserX,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/useAuthStore';
import { useUIStore } from '@/store/useUIStore';
import { userService } from '@/services/userService';
import { authService } from '@/services/authService';
import { validateFullName, validatePassword, validateUsername } from '@/utils/validators';
import { getApiErrorMessage } from '@/utils/errorHandler';
import Avatar from '@/components/common/Avatar';
import Input from '@/components/common/Input';
import Button from '@/components/common/Button';
import { Spinner } from '@/components/common/Feedback';

const TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'security', label: 'Password', icon: Lock },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'privacy', label: 'Privacy', icon: Shield },
  { id: 'theme', label: 'Appearance', icon: Palette },
  { id: 'blocked', label: 'Blocked Users', icon: UserX },
];

export function SettingsPage() {
  const navigate = useNavigate();
  const { user, setUser, logout } = useAuthStore();
  const { theme, setTheme } = useUIStore();

  const [activeTab, setActiveTab] = useState('profile');

  // Profile form
  const [profile, setProfile] = useState({
    fullName: user?.fullName || '',
    username: user?.username || '',
    bio: user?.bio || '',
    statusText: user?.statusText || 'Available on FoxMeet',
  });
  const [profileErrors, setProfileErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Password form
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [savingPassword, setSavingPassword] = useState(false);

  // Preferences
  const [notifications, setNotifications] = useState({
    messageSounds: user?.settings?.notifications?.messageSounds ?? true,
    desktopNotifications: user?.settings?.notifications?.desktopNotifications ?? true,
    callRingtone: user?.settings?.notifications?.callRingtone ?? true,
    emailDigest: user?.settings?.notifications?.emailDigest ?? false,
  });

  const [privacy, setPrivacy] = useState({
    showOnlineStatus: user?.settings?.privacy?.showOnlineStatus ?? true,
    readReceipts: user?.settings?.privacy?.readReceipts ?? true,
    whoCanCall: user?.settings?.privacy?.whoCanCall || 'everyone',
  });
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Blocked users
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [loadingBlocked, setLoadingBlocked] = useState(false);

  const fetchBlockedUsers = useCallback(async () => {
    setLoadingBlocked(true);
    try {
      const data = await userService.getBlockedUsers();
      setBlockedUsers(Array.isArray(data) ? data : data?.blockedUsers || data?.users || []);
    } catch {
      setBlockedUsers([]);
    } finally {
      setLoadingBlocked(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'blocked') {
      fetchBlockedUsers();
    }
  }, [activeTab, fetchBlockedUsers]);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose a valid image file.');
      return;
    }

    const formData = new FormData();
    formData.append('avatar', file);
    setUploadingAvatar(true);
    try {
      const res = await userService.updateAvatar(formData);
      const updatedUser = res?.user || { ...user, avatar: res?.avatar };
      setUser(updatedUser);
      toast.success('Profile picture updated!');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to upload profile picture.'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const errs = {
      fullName: validateFullName(profile.fullName),
      username: validateUsername(profile.username),
    };
    if (errs.fullName || errs.username) {
      setProfileErrors(errs);
      return;
    }

    setSavingProfile(true);
    try {
      const res = await userService.updateProfile({
        fullName: profile.fullName.trim(),
        username: profile.username.trim().toLowerCase(),
        bio: profile.bio.trim(),
        statusText: profile.statusText.trim(),
      });
      setUser(res?.user || { ...user, ...profile });
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not update profile.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    const errs = {
      currentPassword: passwords.currentPassword ? '' : 'Current password is required.',
      newPassword: validatePassword(passwords.newPassword),
      confirmNewPassword:
        passwords.confirmNewPassword !== passwords.newPassword
          ? 'New passwords do not match.'
          : '',
    };
    if (Object.values(errs).some(Boolean)) {
      setPasswordErrors(errs);
      return;
    }

    setSavingPassword(true);
    try {
      await authService.changePassword(passwords);
      setPasswords({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
      toast.success('Password changed successfully!');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to change password.'));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSavePreferences = async (nextNotifications, nextPrivacy, nextTheme = theme) => {
    setSavingPrefs(true);
    try {
      const res = await userService.updateSettings({
        notifications: nextNotifications,
        privacy: nextPrivacy,
        theme: nextTheme,
      });
      if (res?.user) setUser(res.user);
      toast.success('Preferences saved');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to save settings.'));
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleUnblock = async (userId) => {
    try {
      await userService.unblockUser(userId);
      setBlockedUsers((prev) => prev.filter((u) => (u._id || u.id) !== userId));
      toast.success('User unblocked');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to unblock user.'));
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#F8FAFC]">Profile &amp; Settings</h2>
          <p className="text-sm text-[#94A3B8]">
            Manage your identity, security, notifications, privacy, and theme.
          </p>
        </div>
        <Button variant="danger" onClick={handleLogout}>
          <LogOut className="h-4 w-4" />
          Logout
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-4">
        {/* Settings Tabs */}
        <aside className="fox-card p-2 h-fit space-y-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                activeTab === id
                  ? 'bg-[#F97316] text-white shadow-fox-glow'
                  : 'text-[#94A3B8] hover:bg-[#151F30] hover:text-[#F8FAFC]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </aside>

        {/* Tab Content */}
        <div className="lg:col-span-3 fox-card p-6">
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[#2A374C]">
                <div className="relative w-fit">
                  <Avatar
                    src={user?.avatar}
                    name={user?.fullName || user?.username}
                    size="xl"
                  />
                  <label className="absolute bottom-0 right-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#F97316] text-white shadow-lg hover:bg-[#EA580C] transition">
                    <Camera className="h-4 w-4" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      disabled={uploadingAvatar}
                      className="hidden"
                    />
                  </label>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#F8FAFC]">{user?.fullName}</h3>
                  <p className="text-sm text-[#94A3B8]">{user?.email}</p>
                  <p className="text-xs text-[#FB923C] mt-1">
                    {uploadingAvatar ? 'Uploading photo...' : 'Click camera icon to update avatar'}
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Full Name"
                    value={profile.fullName}
                    onChange={(e) => {
                      setProfile((p) => ({ ...p, fullName: e.target.value }));
                      setProfileErrors((p) => ({ ...p, fullName: '' }));
                    }}
                    error={profileErrors.fullName}
                  />
                  <Input
                    label="Username"
                    value={profile.username}
                    onChange={(e) => {
                      setProfile((p) => ({ ...p, username: e.target.value }));
                      setProfileErrors((p) => ({ ...p, username: '' }));
                    }}
                    error={profileErrors.username}
                  />
                </div>

                <Input
                  label="Status Message"
                  value={profile.statusText}
                  onChange={(e) => setProfile((p) => ({ ...p, statusText: e.target.value }))}
                  placeholder="In a meeting, Available, Focus mode..."
                />

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                    Bio
                  </label>
                  <textarea
                    rows={3}
                    value={profile.bio}
                    onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value }))}
                    placeholder="Tell teammates a little about yourself..."
                    className="fox-input resize-none"
                  />
                </div>

                <Button type="submit" loading={savingProfile}>
                  Save Profile Changes
                </Button>
              </form>
            </div>
          )}

          {activeTab === 'security' && (
            <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
              <h3 className="text-lg font-bold text-[#F8FAFC]">Change Password</h3>
              <p className="text-xs text-[#94A3B8]">
                Update your password regularly to keep your FoxMeet account secure.
              </p>

              <Input
                label="Current Password"
                type="password"
                value={passwords.currentPassword}
                onChange={(e) => {
                  setPasswords((p) => ({ ...p, currentPassword: e.target.value }));
                  setPasswordErrors((p) => ({ ...p, currentPassword: '' }));
                }}
                error={passwordErrors.currentPassword}
              />
              <Input
                label="New Password"
                type="password"
                value={passwords.newPassword}
                onChange={(e) => {
                  setPasswords((p) => ({ ...p, newPassword: e.target.value }));
                  setPasswordErrors((p) => ({ ...p, newPassword: '' }));
                }}
                error={passwordErrors.newPassword}
              />
              <Input
                label="Confirm New Password"
                type="password"
                value={passwords.confirmNewPassword}
                onChange={(e) => {
                  setPasswords((p) => ({ ...p, confirmNewPassword: e.target.value }));
                  setPasswordErrors((p) => ({ ...p, confirmNewPassword: '' }));
                }}
                error={passwordErrors.confirmNewPassword}
              />
              <Button type="submit" loading={savingPassword}>
                Update Password
              </Button>
            </form>
          )}

          {activeTab === 'notifications' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg font-bold text-[#F8FAFC]">Notification Preferences</h3>
                <p className="text-xs text-[#94A3B8]">
                  Choose how FoxMeet alerts you about messages and incoming calls.
                </p>
              </div>

              <div className="space-y-3">
                {[
                  {
                    key: 'messageSounds',
                    title: 'Message sound alerts',
                    desc: 'Play a subtle chime when receiving new chat messages.',
                  },
                  {
                    key: 'desktopNotifications',
                    title: 'Desktop push notifications',
                    desc: 'Show browser alerts when FoxMeet is in the background.',
                  },
                  {
                    key: 'callRingtone',
                    title: 'Incoming call ringtone',
                    desc: 'Ring when someone starts a 1:1 audio or video call.',
                  },
                  {
                    key: 'emailDigest',
                    title: 'Missed activity email summary',
                    desc: 'Receive email summaries for missed calls and scheduled meetings.',
                  },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between gap-4 rounded-xl bg-[#0B1120]/70 border border-[#2A374C] p-4 cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#F8FAFC]">{item.title}</p>
                      <p className="text-xs text-[#94A3B8]">{item.desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(notifications[item.key])}
                      onChange={(e) =>
                        setNotifications((prev) => ({ ...prev, [item.key]: e.target.checked }))
                      }
                      className="h-5 w-5 accent-[#F97316] rounded cursor-pointer"
                    />
                  </label>
                ))}
              </div>

              <Button
                loading={savingPrefs}
                onClick={() => handleSavePreferences(notifications, privacy)}
              >
                Save Notification Settings
              </Button>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg font-bold text-[#F8FAFC]">Privacy Controls</h3>
                <p className="text-xs text-[#94A3B8]">
                  Manage who can see your presence and contact you directly.
                </p>
              </div>

              <div className="space-y-3">
                <label className="flex items-center justify-between gap-4 rounded-xl bg-[#0B1120]/70 border border-[#2A374C] p-4 cursor-pointer">
                  <div>
                    <p className="text-sm font-semibold text-[#F8FAFC]">Show Online Status</p>
                    <p className="text-xs text-[#94A3B8]">
                      Allow contacts to see when you are active on FoxMeet.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={privacy.showOnlineStatus}
                    onChange={(e) =>
                      setPrivacy((p) => ({ ...p, showOnlineStatus: e.target.checked }))
                    }
                    className="h-5 w-5 accent-[#F97316]"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 rounded-xl bg-[#0B1120]/70 border border-[#2A374C] p-4 cursor-pointer">
                  <div>
                    <p className="text-sm font-semibold text-[#F8FAFC]">Read Receipts</p>
                    <p className="text-xs text-[#94A3B8]">
                      Display green double-ticks when you have read incoming messages.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={privacy.readReceipts}
                    onChange={(e) =>
                      setPrivacy((p) => ({ ...p, readReceipts: e.target.checked }))
                    }
                    className="h-5 w-5 accent-[#F97316]"
                  />
                </label>

                <div className="rounded-xl bg-[#0B1120]/70 border border-[#2A374C] p-4 space-y-2">
                  <label className="block text-sm font-semibold text-[#F8FAFC]">
                    Who can call me directly
                  </label>
                  <select
                    value={privacy.whoCanCall}
                    onChange={(e) => setPrivacy((p) => ({ ...p, whoCanCall: e.target.value }))}
                    className="fox-input"
                  >
                    <option value="everyone">Everyone on FoxMeet</option>
                    <option value="contacts">Contacts Only</option>
                    <option value="nobody">No one (Do Not Disturb)</option>
                  </select>
                </div>
              </div>

              <Button
                loading={savingPrefs}
                onClick={() => handleSavePreferences(notifications, privacy)}
              >
                Save Privacy Settings
              </Button>
            </div>
          )}

          {activeTab === 'theme' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg font-bold text-[#F8FAFC]">Theme Settings</h3>
                <p className="text-xs text-[#94A3B8]">
                  Select your preferred FoxMeet dark workspace aesthetic.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  {
                    id: 'dark',
                    name: 'FoxMeet Navy',
                    desc: 'Signature navy & fox orange palette',
                    swatch: 'bg-[#0B1120] border-[#F97316]',
                  },
                  {
                    id: 'midnight',
                    name: 'Deep Slate',
                    desc: 'Cool slate contrast for long sessions',
                    swatch: 'bg-[#0F172A] border-[#FB923C]',
                  },
                  {
                    id: 'oled',
                    name: 'Charcoal OLED',
                    desc: 'Ultra-dark charcoal surface',
                    swatch: 'bg-[#05070C] border-[#F97316]',
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setTheme(opt.id);
                      handleSavePreferences(notifications, privacy, opt.id);
                    }}
                    className={`rounded-2xl border p-4 text-left transition ${
                      theme === opt.id
                        ? 'border-[#F97316] bg-[#F97316]/10'
                        : 'border-[#2A374C] bg-[#0B1120]/60 hover:border-[#3A4B66]'
                    }`}
                  >
                    <div className={`mb-3 h-10 w-full rounded-xl border-2 ${opt.swatch}`} />
                    <p className="text-sm font-bold text-[#F8FAFC]">{opt.name}</p>
                    <p className="mt-1 text-xs text-[#94A3B8]">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'blocked' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-bold text-[#F8FAFC]">Blocked Users</h3>
                <p className="text-xs text-[#94A3B8]">
                  Blocked users cannot message or call you on FoxMeet.
                </p>
              </div>

              {loadingBlocked ? (
                <div className="py-10">
                  <Spinner size="sm" label="Loading blocked users..." />
                </div>
              ) : blockedUsers.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#94A3B8]">
                  You haven&apos;t blocked any users.
                </p>
              ) : (
                <div className="divide-y divide-[#2A374C]/60 rounded-xl border border-[#2A374C] bg-[#0B1120]/60">
                  {blockedUsers.map((bUser) => {
                    const bid = bUser._id || bUser.id;
                    return (
                      <div
                        key={bid}
                        className="flex items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar
                            src={bUser.avatar}
                            name={bUser.fullName || bUser.username}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#F8FAFC]">
                              {bUser.fullName}
                            </p>
                            <p className="truncate text-xs text-[#94A3B8]">@{bUser.username}</p>
                          </div>
                        </div>
                        <Button size="sm" variant="secondary" onClick={() => handleUnblock(bid)}>
                          Unblock
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default SettingsPage;
