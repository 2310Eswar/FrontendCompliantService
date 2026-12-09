import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Building2,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { authApi } from '@/api/authApi';
import { useAuth } from '@/context/AuthContext';
import { parseApiError } from '@/utils/apiError';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';

export const ProfilePage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user, refreshProfile } = useAuth();
  const queryClient = useQueryClient();

  const {
    data: profile,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['user-profile', user?.id ?? null],
    enabled: Boolean(user?.id),
    queryFn: () => authApi.getMe(),
  });

  const {
    data: sessions,
    isLoading: sessionsLoading,
    refetch: refetchSessions,
  } = useQuery({
    queryKey: ['user-sessions', user?.id ?? null],
    enabled: Boolean(user?.id),
    queryFn: () => authApi.listSessions(),
  });

  const activeProfile = profile ?? user;

  const [fullName, setFullName] = useState(activeProfile?.fullName ?? '');
  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'ta'>(
    activeProfile?.preferredLanguage === 'ta' ? 'ta' : 'en'
  );
  const [emailUpdates, setEmailUpdates] = useState<boolean>(
    activeProfile?.notificationPreferences?.emailUpdates !== false
  );
  const [slaAlerts, setSlaAlerts] = useState<boolean>(
    activeProfile?.notificationPreferences?.slaAlerts !== false
  );

  const [contactChannel, setContactChannel] = useState<'EMAIL' | 'MOBILE'>('EMAIL');
  const [newContact, setNewContact] = useState('');
  const [otpPending, setOtpPending] = useState(false);
  const [otpCode, setOtpCode] = useState('');

  useEffect(() => {
    if (!activeProfile) return;
    setFullName(activeProfile.fullName ?? '');
    setPreferredLanguage(activeProfile.preferredLanguage === 'ta' ? 'ta' : 'en');
    setEmailUpdates(activeProfile.notificationPreferences?.emailUpdates !== false);
    setSlaAlerts(activeProfile.notificationPreferences?.slaAlerts !== false);
  }, [
    activeProfile?.id,
    activeProfile?.fullName,
    activeProfile?.preferredLanguage,
    activeProfile?.notificationPreferences?.emailUpdates,
    activeProfile?.notificationPreferences?.slaAlerts,
  ]);

  const updateProfileMutation = useMutation({
    mutationFn: () =>
      authApi.updateProfile({
        fullName: fullName.trim(),
        preferredLanguage,
        notificationPreferences: {
          emailUpdates,
          slaAlerts,
        },
      }),
    onSuccess: async (updated) => {
      if (updated.preferredLanguage === 'ta' || updated.preferredLanguage === 'en') {
        void i18n.changeLanguage(updated.preferredLanguage);
      }
      await refreshProfile();
      void queryClient.invalidateQueries({ queryKey: ['user-profile', user?.id ?? null] });
      toast.success(t('profile.saved', 'Profile updated'));
    },
    onError: (err) => {
      toast.error(parseApiError(err, t('errors.generic')).message);
    },
  });

  const requestContactOtpMutation = useMutation({
    mutationFn: () =>
      authApi.requestContactChange({
        channel: contactChannel,
        newContact: newContact.trim(),
      }),
    onSuccess: (res) => {
      setOtpPending(true);
      toast.success(
        res.message ||
          t('profile.otpSent', 'If eligible, a verification OTP has been dispatched.')
      );
    },
    onError: (err) => {
      toast.error(parseApiError(err, t('errors.generic')).message);
    },
  });

  const verifyContactOtpMutation = useMutation({
    mutationFn: () =>
      authApi.verifyContactChange({
        channel: contactChannel,
        newContact: newContact.trim(),
        otp: otpCode.trim(),
      }),
    onSuccess: async () => {
      setOtpPending(false);
      setNewContact('');
      setOtpCode('');
      await refreshProfile();
      void refetch();
      toast.success(t('profile.contactUpdated', 'Contact details updated'));
    },
    onError: (err) => {
      toast.error(parseApiError(err, t('errors.generic')).message);
    },
  });

  const revokeOthersMutation = useMutation({
    mutationFn: () => authApi.revokeOtherSessions(),
    onSuccess: (res) => {
      void refetchSessions();
      toast.success(
        t('profile.sessionsRevoked', 'Revoked {{count}} other session(s).', {
          count: res.revokedCount ?? 0,
        })
      );
    },
    onError: (err) => {
      toast.error(parseApiError(err, t('errors.generic')).message);
    },
  });

  if (isLoading && !activeProfile) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 py-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!activeProfile) {
    return null;
  }

  const roleBadgeLabel =
    activeProfile.role === 'ADMIN'
      ? t('nav.superAdmin', 'Super admin')
      : activeProfile.role === 'CITIZEN'
        ? t('officer.citizenLabel', 'Citizen')
        : `${t(`sla.levels.L${activeProfile.level ?? 0}`, `Level ${activeProfile.level ?? 0}`)} · L${activeProfile.level ?? 0}`;

  const wardDisplay = activeProfile.wardName
    ? activeProfile.wardNumber != null
      ? `Ward ${activeProfile.wardNumber} — ${activeProfile.wardName}`
      : activeProfile.wardName
    : t('profile.deptWideScope', 'Department-wide / City-wide');

  return (
    <div className="mx-auto max-w-4xl space-y-6 py-6" data-testid="profile-page">
      <div className="civic-card flex flex-wrap items-center justify-between gap-4 bg-gradient-to-br from-surface via-surface to-brand-soft/25 p-5 sm:p-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            {t('profile.title', 'My profile')}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {t(
              'profile.subtitle',
              'Manage your personal details, department/ward mapping, contact verification, and active sessions.'
            )}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/35 bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{roleBadgeLabel}</span>
        </span>
      </div>

      {/* Identity & Backend Mapping Card */}
      <section className="civic-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <UserIcon className="h-4 w-4 text-brand" aria-hidden="true" />
          <h2 className="text-base font-semibold text-ink">
            {t('profile.accountMappingHeading', 'Account & role mapping')}
          </h2>
        </div>

        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div className="rounded-md bg-surface-muted/40 p-3">
            <dt className="text-xs font-medium text-ink-muted">
              {t('profile.fullNameLabel', 'Full name')}
            </dt>
            <dd className="mt-0.5 font-semibold text-ink">{activeProfile.fullName}</dd>
          </div>
          <div className="rounded-md bg-surface-muted/40 p-3">
            <dt className="text-xs font-medium text-ink-muted">
              {t('profile.userIdLabel', 'User ID')}
            </dt>
            <dd className="mt-0.5 font-ticket text-xs text-ink break-all">{activeProfile.id}</dd>
          </div>
          <div className="rounded-md bg-surface-muted/40 p-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('profile.emailLabel', 'Email')}</span>
            </dt>
            <dd className="mt-0.5 font-medium text-ink">
              {activeProfile.email ?? t('profile.notSet', 'Not set')}
            </dd>
          </div>
          <div className="rounded-md bg-surface-muted/40 p-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('profile.mobileLabel', 'Mobile')}</span>
            </dt>
            <dd className="mt-0.5 font-medium text-ink">
              {activeProfile.mobile ?? t('profile.notSet', 'Not set')}
            </dd>
          </div>

          {activeProfile.role === 'OFFICER' && (
            <>
              <div className="rounded-md border border-border/70 bg-surface-muted/30 p-3">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('profile.departmentLabel', 'Assigned department')}</span>
                </dt>
                <dd className="mt-0.5 font-semibold text-ink">
                  {activeProfile.departmentName ?? activeProfile.departmentId ?? '—'}
                </dd>
              </div>
              <div className="rounded-md border border-border/70 bg-surface-muted/30 p-3">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('profile.wardLabel', 'Assigned ward scope')}</span>
                </dt>
                <dd className="mt-0.5 font-semibold text-ink">{wardDisplay}</dd>
              </div>
              <div className="rounded-md border border-border/70 bg-surface-muted/30 p-3">
                <dt className="text-xs font-medium text-ink-muted">
                  {t('profile.designationLabel', 'Designation')}
                </dt>
                <dd className="mt-0.5 font-semibold text-ink">
                  {activeProfile.designation ?? roleBadgeLabel}
                </dd>
              </div>
              {activeProfile.officerId && (
                <div className="rounded-md border border-border/70 bg-surface-muted/30 p-3">
                  <dt className="text-xs font-medium text-ink-muted">
                    {t('profile.officerIdLabel', 'Officer ID')}
                  </dt>
                  <dd className="mt-0.5 font-ticket text-xs text-ink break-all">
                    {activeProfile.officerId}
                  </dd>
                </div>
              )}
            </>
          )}
        </dl>
      </section>

      {/* Edit Name, Language & Notification Preferences */}
      <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-brand" aria-hidden="true" />
          <h2 className="text-base font-semibold text-ink">
            {t('profile.preferencesHeading', 'Personal preferences')}
          </h2>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (fullName.trim().length >= 2) {
              updateProfileMutation.mutate();
            }
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="profile-fullname"
              type="text"
              minLength={2}
              maxLength={150}
              required
              label={t('profile.fullNameLabel', 'Full name')}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <div>
              <label
                htmlFor="profile-language"
                className="mb-1 block text-xs font-medium text-ink-muted"
              >
                {t('app.language', 'Language')}
              </label>
              <select
                id="profile-language"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value === 'ta' ? 'ta' : 'en')}
                className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
              >
                <option value="en">English</option>
                <option value="ta">தமிழ் (Tamil)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-sm text-ink">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={emailUpdates}
                onChange={(e) => setEmailUpdates(e.target.checked)}
              />
              <span>{t('profile.emailUpdatesPref', 'Email status updates')}</span>
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={slaAlerts}
                onChange={(e) => setSlaAlerts(e.target.checked)}
              />
              <span>{t('profile.slaAlertsPref', 'SLA & escalation alerts')}</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              variant="primary"
              disabled={fullName.trim().length < 2}
              loading={updateProfileMutation.isPending}
            >
              {t('common.save', 'Save changes')}
            </Button>
            <Link
              to="/change-password"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-border px-3.5 text-sm font-medium text-ink hover:bg-surface-muted"
            >
              <KeyRound className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              <span>{t('nav.changePassword', 'Change password')}</span>
            </Link>
          </div>
        </form>
      </section>

      {/* Contact Update with OTP */}
      <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
        <h2 className="text-base font-semibold text-ink">
          {t('profile.contactChangeHeading', 'Update verified email or mobile')}
        </h2>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newContact.trim()) return;
            if (otpPending) {
              if (otpCode.trim().length === 6) verifyContactOtpMutation.mutate();
            } else {
              requestContactOtpMutation.mutate();
            }
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="contact-channel"
                className="mb-1 block text-xs font-medium text-ink-muted"
              >
                {t('profile.contactChannelLabel', 'Channel')}
              </label>
              <select
                id="contact-channel"
                value={contactChannel}
                disabled={otpPending}
                onChange={(e) =>
                  setContactChannel(e.target.value === 'MOBILE' ? 'MOBILE' : 'EMAIL')
                }
                className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
              >
                <option value="EMAIL">{t('profile.emailLabel', 'Email')}</option>
                <option value="MOBILE">{t('profile.mobileLabel', 'Mobile')}</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <Input
                id="new-contact-input"
                type="text"
                required
                disabled={otpPending}
                label={
                  contactChannel === 'EMAIL'
                    ? t('profile.newEmailLabel', 'New email address')
                    : t('profile.newMobileLabel', 'New mobile number (+91...)')
                }
                value={newContact}
                onChange={(e) => setNewContact(e.target.value)}
              />
            </div>
          </div>

          {otpPending && (
            <div className="max-w-xs">
              <Input
                id="contact-otp-code"
                type="text"
                maxLength={6}
                required
                label={t('profile.otpCodeLabel', '6-digit verification OTP')}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {!otpPending ? (
              <Button
                type="submit"
                variant="secondary"
                disabled={!newContact.trim()}
                loading={requestContactOtpMutation.isPending}
              >
                {t('profile.sendOtpBtn', 'Send verification OTP')}
              </Button>
            ) : (
              <>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={otpCode.trim().length !== 6}
                  loading={verifyContactOtpMutation.isPending}
                >
                  {t('profile.verifyOtpBtn', 'Verify & update')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setOtpPending(false);
                    setOtpCode('');
                  }}
                >
                  {t('common.back', 'Cancel')}
                </Button>
              </>
            )}
          </div>
        </form>
      </section>

      {/* Active Sessions */}
      <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">
            {t('profile.sessionsHeading', 'Active sessions')}
          </h2>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={revokeOthersMutation.isPending}
            onClick={() => revokeOthersMutation.mutate()}
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            {t('profile.revokeOthersBtn', 'Sign out other sessions')}
          </Button>
        </div>

        {sessionsLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : !sessions || sessions.length === 0 ? (
          <p className="text-xs text-ink-muted">
            {t('profile.noActiveSessions', 'Only your current session is active.')}
          </p>
        ) : (
          <ul className="space-y-2 text-xs">
            {sessions.map((s) => (
              <li
                key={s.familyId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-muted/40 px-3 py-2"
              >
                <div className="space-y-0.5">
                  <div className="font-ticket font-semibold text-ink">
                    {s.current
                      ? t('profile.currentSession', 'Current session')
                      : t('profile.otherSession', 'Session')}
                  </div>
                  <div className="text-ink-muted">
                    {t('profile.sessionCreated', 'Started')}:{' '}
                    {new Date(s.createdAt).toLocaleString()}
                  </div>
                </div>
                <div className="text-ink-muted">
                  {t('profile.sessionExpires', 'Expires')}: {new Date(s.expiresAt).toLocaleString()}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default ProfilePage;
