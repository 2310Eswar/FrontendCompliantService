import React, { useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Eye,
  KeyRound,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { typedApi, type Schemas } from '@/api/typedApi';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { parseApiError } from '@/utils/apiError';

type UserRoleTab = 'CITIZEN' | 'OFFICER';
type UserStatus = NonNullable<Schemas['AdminUserSummaryDto']['status']>;
type DialogAction =
  | 'reveal'
  | 'suspend'
  | 'reactivate'
  | 'restrict'
  | 'allow'
  | 'reset'
  | 'anonymize';

const USER_STATUS_BADGE: Record<UserStatus, string> = {
  ACTIVE: 'border-success/40 bg-success-bg text-success',
  RESTRICTED: 'border-amber-signal/45 bg-amber-bg text-amber-text',
  SUSPENDED: 'border-crimson/40 bg-crimson-bg text-crimson',
  ANONYMIZED: 'border-border-strong/40 bg-surface-muted text-ink-muted',
};

export const AdminUsersPanel: React.FC = () => {
  const { t } = useTranslation();
  const qc = useQueryClient();

  const [roleTab, setRoleTab] = useState<UserRoleTab>('CITIZEN');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [levelFilter, setLevelFilter] = useState<string>('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('');
  const [wardFilter, setWardFilter] = useState<string>('');
  const [sortOption, setSortOption] = useState<'newest' | 'name' | 'lastLogin'>('newest');
  const [page, setPage] = useState(0);

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [revealedContact, setRevealedContact] = useState<Schemas['RevealedContactDto'] | null>(null);

  const [activeDialog, setActiveDialog] = useState<DialogAction | null>(null);
  const [reasonInput, setReasonInput] = useState('');
  const [confirmPhraseInput, setConfirmPhraseInput] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [isConflictError, setIsConflictError] = useState(false);

  const sortConfig =
    sortOption === 'name'
      ? { sortBy: 'fullName', direction: 'asc' }
      : sortOption === 'lastLogin'
        ? { sortBy: 'lastLoginAt', direction: 'desc' }
        : { sortBy: 'createdAt', direction: 'desc' };

  const { data: deptsPage } = useQuery({
    queryKey: ['admin-depts-lookup'],
    queryFn: () => typedApi.get('/api/admin/departments', { query: { page: 0, size: 50 } }),
    enabled: roleTab === 'OFFICER',
  });

  const { data: wardsLookup } = useQuery({
    queryKey: ['wards-lookup'],
    queryFn: () => typedApi.get('/api/wards'),
    enabled: roleTab === 'OFFICER',
  });

  const { data: usersPage, isLoading: listLoading } = useQuery({
    queryKey: [
      'admin-users',
      {
        roleTab,
        search,
        statusFilter,
        levelFilter,
        departmentFilter,
        wardFilter,
        sortOption,
        page,
      },
    ],
    queryFn: () =>
      typedApi.get('/api/admin/users', {
        query: {
          role: roleTab,
          status: (statusFilter || undefined) as UserStatus | undefined,
          level: roleTab === 'OFFICER' && levelFilter !== '' ? Number(levelFilter) : undefined,
          departmentId:
            roleTab === 'OFFICER' && departmentFilter ? departmentFilter : undefined,
          wardId: roleTab === 'OFFICER' && wardFilter ? wardFilter : undefined,
          search: search.trim() || undefined,
          page,
          size: 15,
          sortBy: sortConfig.sortBy,
          direction: sortConfig.direction,
        },
      }),
  });

  const {
    data: userDetail,
    isLoading: detailLoading,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ['admin-user-detail', selectedUserId],
    queryFn: () => {
      if (!selectedUserId) throw new Error('No user selected');
      return typedApi.get('/api/admin/users/{id}', {
        pathParams: { id: selectedUserId },
      });
    },
    enabled: Boolean(selectedUserId),
  });

  const { data: recentAudit } = useQuery({
    queryKey: ['admin-user-audit', selectedUserId],
    queryFn: () => {
      if (!selectedUserId) throw new Error('No user selected');
      return typedApi.get('/api/admin/audit-log', {
        query: { entityType: 'USER', entityId: selectedUserId, page: 0, size: 8 },
      });
    },
    enabled: Boolean(selectedUserId),
  });

  const openActionDialog = (action: DialogAction) => {
    setReasonInput('');
    setConfirmPhraseInput('');
    setActionError(null);
    setIsConflictError(false);
    setActiveDialog(action);
  };

  const refreshSelectedAndList = async () => {
    setIsConflictError(false);
    setActionError(null);
    await Promise.all([
      refetchDetail(),
      qc.invalidateQueries({ queryKey: ['admin-users'] }),
      qc.invalidateQueries({ queryKey: ['admin-user-audit', selectedUserId] }),
      qc.invalidateQueries({ queryKey: ['admin-audit-log'] }),
    ]);
  };

  const actionMutation = useMutation({
    mutationFn: async () => {
      if (!userDetail?.id) throw new Error('Missing user ID');
      const id = userDetail.id;
      const version = userDetail.version ?? 0;
      const cleanReason = reasonInput.trim();

      switch (activeDialog) {
        case 'reveal': {
          const revealed = await typedApi.post('/api/admin/users/{id}/reveal-contact', {
            pathParams: { id },
            body: { reason: cleanReason, version },
          });
          return { kind: 'reveal' as const, revealed };
        }
        case 'suspend': {
          const updated = await typedApi.post('/api/admin/users/{id}/suspend', {
            pathParams: { id },
            body: { reason: cleanReason, version },
          });
          return { kind: 'update' as const, updated };
        }
        case 'reactivate': {
          const updated = await typedApi.post('/api/admin/users/{id}/reactivate', {
            pathParams: { id },
            body: { reason: cleanReason || undefined, version },
          });
          return { kind: 'update' as const, updated };
        }
        case 'restrict': {
          const updated = await typedApi.post('/api/admin/users/{id}/restrict-posting', {
            pathParams: { id },
            body: { reason: cleanReason, version },
          });
          return { kind: 'update' as const, updated };
        }
        case 'allow': {
          const updated = await typedApi.post('/api/admin/users/{id}/allow-posting', {
            pathParams: { id },
            body: { reason: cleanReason || undefined, version },
          });
          return { kind: 'update' as const, updated };
        }
        case 'reset': {
          const updated = await typedApi.post('/api/admin/users/{id}/send-password-reset', {
            pathParams: { id },
            body: { reason: cleanReason || undefined, version },
          });
          return { kind: 'update' as const, updated };
        }
        case 'anonymize': {
          const updated = await typedApi.post('/api/admin/users/{id}/anonymize', {
            pathParams: { id },
            body: {
              confirmationPhrase: confirmPhraseInput.trim(),
              reason: cleanReason || undefined,
              version,
            },
          });
          return { kind: 'update' as const, updated };
        }
        default:
          throw new Error('Unknown action');
      }
    },
    onSuccess: (res) => {
      if (res.kind === 'reveal') {
        setRevealedContact(res.revealed);
      } else {
        qc.setQueryData(['admin-user-detail', res.updated.id], res.updated);
        if (activeDialog === 'anonymize') {
          setRevealedContact(null);
        }
      }
      setActiveDialog(null);
      setActionError(null);
      setIsConflictError(false);
      toast.success(t('admin.users.actionSuccess', 'User account updated'));
      void qc.invalidateQueries({ queryKey: ['admin-users'] });
      void qc.invalidateQueries({ queryKey: ['admin-user-audit', selectedUserId] });
      void qc.invalidateQueries({ queryKey: ['admin-audit-log'] });
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      setActionError(parsed.message);
      setIsConflictError(parsed.isConflict);
      if (parsed.isForbidden || parsed.isValidation || parsed.isRateLimited) {
        toast.error(parsed.message);
      }
    },
  });

  const handleSelectUser = (userId: string | undefined) => {
    if (!userId) return;
    setSelectedUserId(userId);
    setRevealedContact(null);
    setActionError(null);
    setIsConflictError(false);
  };

  const statusLabel = (s?: UserStatus) => {
    switch (s) {
      case 'SUSPENDED':
        return t('admin.users.statuses.SUSPENDED', 'Suspended');
      case 'RESTRICTED':
        return t('admin.users.statuses.RESTRICTED', 'Posting restricted');
      case 'ANONYMIZED':
        return t('admin.users.statuses.ANONYMIZED', 'Anonymized');
      default:
        return t('admin.users.statuses.ACTIVE', 'Active');
    }
  };

  const requiresReason =
    activeDialog === 'reveal' || activeDialog === 'suspend' || activeDialog === 'restrict';
  const reasonInvalid = requiresReason && reasonInput.trim().length < 5;
  const phraseInvalid =
    activeDialog === 'anonymize' && confirmPhraseInput.trim() !== 'ANONYMIZE';

  const dialogMeta: Record<
    DialogAction,
    { title: string; desc: string; danger?: boolean; submitLabel: string }
  > = {
    reveal: {
      title: t('admin.users.revealContactBtn', 'Reveal contact'),
      desc: t(
        'admin.users.revealNotice',
        'Viewing full email and mobile details is recorded permanently in the admin audit log with your reason and IP.'
      ),
      submitLabel: t('admin.users.revealContactBtn', 'Reveal contact'),
    },
    suspend: {
      title: t('admin.users.confirmSuspendTitle', 'Suspend user account'),
      desc: t(
        'admin.users.confirmSuspendDesc',
        'Revokes all refresh sessions and invalidates active access tokens immediately. Existing complaints keep running.'
      ),
      danger: true,
      submitLabel: t('admin.users.suspendBtn', 'Suspend'),
    },
    reactivate: {
      title: t('admin.users.confirmReactivateTitle', 'Reactivate user account'),
      desc: t('admin.users.confirmReactivateDesc', 'Restores sign-in access for this account.'),
      submitLabel: t('admin.users.reactivateBtn', 'Reactivate'),
    },
    restrict: {
      title: t('admin.users.confirmRestrictTitle', 'Restrict complaint posting'),
      desc: t(
        'admin.users.confirmRestrictDesc',
        'Citizen can still sign in and track complaints, but submitting new complaints returns 403.'
      ),
      submitLabel: t('admin.users.restrictPostingBtn', 'Restrict posting'),
    },
    allow: {
      title: t('admin.users.confirmAllowTitle', 'Restore complaint posting'),
      desc: t('admin.users.confirmAllowDesc', 'Allows this citizen to submit new complaints again.'),
      submitLabel: t('admin.users.allowPostingBtn', 'Allow posting'),
    },
    reset: {
      title: t('admin.users.confirmResetTitle', 'Send password reset OTP'),
      desc: t(
        'admin.users.confirmResetDesc',
        'Sends a 6-digit password reset OTP to the citizen. Admins never view or set citizen passwords.'
      ),
      submitLabel: t('admin.users.sendResetBtn', 'Send password reset'),
    },
    anonymize: {
      title: t('admin.users.confirmAnonymizeTitle', 'Permanently anonymize user PII'),
      desc: t(
        'admin.users.confirmAnonymizeDesc',
        'Irreversible: replaces name, email, and mobile with placeholders and revokes all sessions while keeping complaints as public records.'
      ),
      danger: true,
      submitLabel: t('admin.users.anonymizeBtn', 'Anonymize'),
    },
  };

  const countEntries = Object.entries(userDetail?.complaintCountsByStatus ?? {});
  const isProtectedAdmin = userDetail?.role === 'ADMIN';
  const isAnonymized = userDetail?.status === 'ANONYMIZED';

  return (
    <div className="space-y-4">
      {/* Sub-tabs: Citizens vs Officers */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="User roles"
          className="inline-flex rounded-xl border border-border bg-surface-muted/50 p-1 shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={roleTab === 'CITIZEN'}
            data-testid="users-tab-citizens"
            onClick={() => {
              setRoleTab('CITIZEN');
              setPage(0);
            }}
            className={`min-h-[38px] rounded-lg px-4 text-xs font-semibold transition-all ${
              roleTab === 'CITIZEN'
                ? 'bg-surface text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            {t('admin.users.citizensTab', 'Citizens')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={roleTab === 'OFFICER'}
            data-testid="users-tab-officers"
            onClick={() => {
              setRoleTab('OFFICER');
              setPage(0);
            }}
            className={`min-h-[38px] rounded-lg px-4 text-xs font-semibold transition-all ${
              roleTab === 'OFFICER'
                ? 'bg-surface text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            {t('admin.users.officersTab', 'Officers')}
          </button>
        </div>
      </div>

      {/* Filters bar */}
      <div className="civic-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Input
            id="admin-users-search"
            label={t('admin.users.searchLabel', 'Search users')}
            value={search}
            onChange={(e) => {
              setPage(0);
              setSearch(e.target.value);
            }}
            placeholder={t(
              'admin.users.searchPlaceholder',
              'Name or masked contact (e.g. e***@gmail.com)'
            )}
          />
        </div>

        <div>
          <label htmlFor="users-status-filter" className="mb-1.5 block text-xs font-semibold tracking-wide text-ink-muted">
            {t('admin.users.statusLabel', 'Account status')}
          </label>
          <select
            id="users-status-filter"
            value={statusFilter}
            onChange={(e) => {
              setPage(0);
              setStatusFilter(e.target.value);
            }}
            className="civic-select text-xs"
          >
            <option value="">{t('admin.users.allStatuses', 'All statuses')}</option>
            <option value="ACTIVE">{t('admin.users.statuses.ACTIVE', 'Active')}</option>
            <option value="RESTRICTED">
              {t('admin.users.statuses.RESTRICTED', 'Posting restricted')}
            </option>
            <option value="SUSPENDED">{t('admin.users.statuses.SUSPENDED', 'Suspended')}</option>
            <option value="ANONYMIZED">{t('admin.users.statuses.ANONYMIZED', 'Anonymized')}</option>
          </select>
        </div>

        <div>
          <label htmlFor="users-sort-select" className="mb-1.5 block text-xs font-semibold tracking-wide text-ink-muted">
            {t('admin.users.sortLabel', 'Sort by')}
          </label>
          <select
            id="users-sort-select"
            value={sortOption}
            onChange={(e) => {
              setPage(0);
              setSortOption(e.target.value as 'newest' | 'name' | 'lastLogin');
            }}
            className="civic-select text-xs"
          >
            <option value="newest">{t('admin.users.sortNewest', 'Newest first')}</option>
            <option value="name">{t('admin.users.sortName', 'Name (A-Z)')}</option>
            <option value="lastLogin">{t('admin.users.sortLastLogin', 'Last login')}</option>
          </select>
        </div>

        {roleTab === 'OFFICER' && (
          <div>
            <label htmlFor="users-level-filter" className="mb-1.5 block text-xs font-semibold tracking-wide text-ink-muted">
              {t('admin.users.levelLabel', 'Level')}
            </label>
            <select
              id="users-level-filter"
              value={levelFilter}
              onChange={(e) => {
                setPage(0);
                setLevelFilter(e.target.value);
              }}
              className="civic-select text-xs"
            >
              <option value="">{t('admin.users.allLevels', 'All levels')}</option>
              <option value="0">L0</option>
              <option value="1">L1</option>
              <option value="2">L2</option>
              <option value="3">L3</option>
            </select>
          </div>
        )}
      </div>

      {roleTab === 'OFFICER' && (
        <div className="civic-card grid gap-3 p-4 sm:grid-cols-2">
          <div>
            <label htmlFor="users-dept-filter" className="mb-1.5 block text-xs font-semibold tracking-wide text-ink-muted">
              {t('admin.users.deptLabel', 'Department')}
            </label>
            <select
              id="users-dept-filter"
              value={departmentFilter}
              onChange={(e) => {
                setPage(0);
                setDepartmentFilter(e.target.value);
              }}
              className="civic-select text-xs"
            >
              <option value="">{t('admin.users.allDepts', 'All departments')}</option>
              {(deptsPage?.content ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="users-ward-filter" className="mb-1.5 block text-xs font-semibold tracking-wide text-ink-muted">
              {t('admin.users.wardLabel', 'Ward')}
            </label>
            <select
              id="users-ward-filter"
              value={wardFilter}
              onChange={(e) => {
                setPage(0);
                setWardFilter(e.target.value);
              }}
              className="civic-select text-xs"
            >
              <option value="">{t('admin.users.allWards', 'All wards')}</option>
              {(wardsLookup ?? []).map((w) => (
                <option key={w.id} value={w.id}>
                  {w.wardNumber} - {w.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Dense, quiet table */}
      {listLoading ? (
        <Skeleton className="h-56 w-full rounded-2xl" />
      ) : (
        <div className="civic-table-wrap">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/45 text-[11px] uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">{t('admin.users.colName', 'Name')}</th>
                <th className="px-4 py-3 font-semibold">
                  {t('admin.users.colContact', 'Masked contact')}
                </th>
                {roleTab === 'OFFICER' && (
                  <th className="px-4 py-3 font-semibold">
                    {t('admin.users.colRole', 'Scope / Role')}
                  </th>
                )}
                <th className="px-4 py-3 font-semibold">
                  {t('admin.users.colStatus', 'Status')}
                </th>
                <th className="px-4 py-3 font-semibold">
                  {t('admin.users.colLastLogin', 'Last login')}
                </th>
                <th className="px-4 py-3 text-right font-semibold">
                  {t('admin.users.colActions', 'Details')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {(usersPage?.content ?? []).length === 0 ? (
                <tr>
                  <td
                    colSpan={roleTab === 'OFFICER' ? 6 : 5}
                    className="px-4 py-10 text-center text-ink-muted"
                  >
                    {t('admin.users.empty', 'No user accounts match the current filters.')}
                  </td>
                </tr>
              ) : (
                (usersPage?.content ?? []).map((u) => {
                  const st = u.status ?? 'ACTIVE';
                  return (
                    <tr
                      key={u.id}
                      data-testid={`user-row-${u.id}`}
                      className="transition-colors hover:bg-surface-muted/40"
                    >
                      <td className="px-4 py-3 font-medium text-ink">
                        <div>{u.fullName}</div>
                        {u.designation && (
                          <div className="text-[11px] text-ink-muted">{u.designation}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-ink-muted">
                        <div className="space-y-0.5">
                          {u.maskedEmail && <div className="font-ticket">{u.maskedEmail}</div>}
                          {u.maskedMobile && <div className="font-ticket">{u.maskedMobile}</div>}
                        </div>
                      </td>
                      {roleTab === 'OFFICER' && (
                        <td className="px-4 py-3 text-ink-muted">
                          <div className="flex flex-col gap-0.5">
                            <span className="font-ticket font-semibold text-ink">
                              L{u.level ?? 0}
                            </span>
                            <span>{u.departmentName ?? '-'}</span>
                            {u.wardName && <span>{u.wardName}</span>}
                          </div>
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${USER_STATUS_BADGE[st]}`}
                        >
                          {statusLabel(st)}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-ticket text-ink-muted">
                        {u.lastLoginAt
                          ? new Date(u.lastLoginAt).toLocaleString()
                          : t('admin.users.neverLoggedIn', 'Never')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => handleSelectUser(u.id)}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          {t('admin.users.viewDetails', 'Inspect')}
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Server-side pagination */}
      {(usersPage?.totalPages ?? 0) > 1 && (
        <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
          <span>
            {(usersPage?.page ?? 0) + 1} / {usersPage?.totalPages ?? 1}
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={usersPage?.first}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={usersPage?.last}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Detail Drawer */}
      <DialogPrimitive.Root
        open={Boolean(selectedUserId)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedUserId(null);
            setRevealedContact(null);
          }
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px]" />
          <DialogPrimitive.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col border-l border-border bg-surface shadow-floating focus:outline-none">
            <div className="flex items-start justify-between gap-3 border-b border-border p-5">
              <div>
                <DialogPrimitive.Title className="text-lg font-bold text-ink">
                  {t('admin.users.drawerTitle', 'User account details')}
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-1 text-xs text-ink-muted">
                  {t(
                    'admin.users.drawerPrivacyNote',
                    'Contact details stay masked by default. Anonymous complaint links are never shown here.'
                  )}
                </DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close
                aria-label="Close drawer"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </DialogPrimitive.Close>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5 text-sm">
              {detailLoading || !userDetail ? (
                <Skeleton className="h-56 w-full" />
              ) : (
                <>
                  {/* Identity & status */}
                  <section className="rounded-lg border border-border bg-surface-muted/30 p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-ink">{userDetail.fullName}</h3>
                        <p className="text-xs text-ink-muted">
                          {userDetail.role === 'ADMIN'
                            ? t('nav.superAdmin', 'Super admin')
                            : userDetail.role === 'OFFICER'
                              ? `${userDetail.designation ?? 'Officer'} (L${userDetail.level ?? 0})`
                              : t('admin.users.citizensTab', 'Citizen')}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          USER_STATUS_BADGE[userDetail.status ?? 'ACTIVE']
                        }`}
                      >
                        {statusLabel(userDetail.status)}
                      </span>
                    </div>

                    <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="text-ink-muted">{t('admin.users.colContact', 'Masked contact')}</dt>
                        <dd className="mt-0.5 font-ticket text-ink">
                          <div>{userDetail.maskedEmail ?? '-'}</div>
                          <div>{userDetail.maskedMobile ?? '-'}</div>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-ink-muted">{t('admin.users.createdAt', 'Created')}</dt>
                        <dd className="mt-0.5 font-ticket text-ink">
                          {userDetail.createdAt
                            ? new Date(userDetail.createdAt).toLocaleString()
                            : '-'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-ink-muted">{t('admin.users.lastLogin', 'Last login')}</dt>
                        <dd className="mt-0.5 font-ticket text-ink">
                          {userDetail.lastLoginAt
                            ? new Date(userDetail.lastLoginAt).toLocaleString()
                            : t('admin.users.neverLoggedIn', 'Never')}
                        </dd>
                      </div>
                      {userDetail.departmentName && (
                        <div>
                          <dt className="text-ink-muted">{t('admin.users.deptLabel', 'Department')}</dt>
                          <dd className="mt-0.5 text-ink">{userDetail.departmentName}</dd>
                        </div>
                      )}
                      {userDetail.wardName && (
                        <div>
                          <dt className="text-ink-muted">{t('admin.users.wardLabel', 'Ward')}</dt>
                          <dd className="mt-0.5 text-ink">
                            {userDetail.wardNumber} - {userDetail.wardName}
                          </dd>
                        </div>
                      )}
                    </dl>

                    {revealedContact && revealedContact.userId === userDetail.id && (
                      <div className="rounded-md border border-brand/40 bg-brand-soft p-3 text-xs">
                        <div className="font-semibold text-brand">
                          {t('admin.users.revealedHeading', 'Unmasked contact (logged)')}
                        </div>
                        <div className="mt-1 space-y-0.5 font-ticket text-ink">
                          <div>{revealedContact.email ?? '-'}</div>
                          <div>{revealedContact.mobile ?? '-'}</div>
                        </div>
                      </div>
                    )}

                    {userDetail.suspensionReason && (
                      <div className="rounded-md border border-crimson/40 bg-crimson-bg p-3 text-xs text-crimson">
                        <span className="font-semibold">{t('admin.users.statuses.SUSPENDED')}: </span>
                        <span>{userDetail.suspensionReason}</span>
                      </div>
                    )}

                    {userDetail.restrictionReason && (
                      <div className="rounded-md border border-amber-signal/45 bg-amber-bg p-3 text-xs text-amber-text">
                        <span className="font-semibold">{t('admin.users.statuses.RESTRICTED')}: </span>
                        <span>{userDetail.restrictionReason}</span>
                      </div>
                    )}

                    {isAnonymized && (
                      <div className="rounded-md border border-border bg-surface p-3 text-xs text-ink-muted">
                        {t(
                          'admin.users.anonymizedBanner',
                          'This account is permanently anonymized and cannot be reactivated or unmasked.'
                        )}
                      </div>
                    )}
                  </section>

                  {/* Actions */}
                  {!isProtectedAdmin && !isAnonymized && (
                    <section className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => openActionDialog('reveal')}
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('admin.users.revealContactBtn', 'Reveal contact')}
                      </Button>

                      {userDetail.active ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          onClick={() => openActionDialog('suspend')}
                        >
                          <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                          {t('admin.users.suspendBtn', 'Suspend')}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          onClick={() => openActionDialog('reactivate')}
                        >
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          {t('admin.users.reactivateBtn', 'Reactivate')}
                        </Button>
                      )}

                      {userDetail.role === 'CITIZEN' &&
                        userDetail.active &&
                        (!userDetail.postingRestricted ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => openActionDialog('restrict')}
                          >
                            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                            {t('admin.users.restrictPostingBtn', 'Restrict posting')}
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => openActionDialog('allow')}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            {t('admin.users.allowPostingBtn', 'Allow posting')}
                          </Button>
                        ))}

                      {userDetail.role === 'CITIZEN' && userDetail.active && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => openActionDialog('reset')}
                        >
                          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                          {t('admin.users.sendResetBtn', 'Send password reset')}
                        </Button>
                      )}

                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-crimson hover:bg-crimson-bg"
                        onClick={() => openActionDialog('anonymize')}
                      >
                        <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('admin.users.anonymizeBtn', 'Anonymize')}
                      </Button>
                    </section>
                  )}

                  {/* Aggregate complaint counts */}
                  <section className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <h4 className="font-bold text-ink">
                        {t(
                          'admin.users.complaintCountsTitle',
                          'Complaint counts by status (aggregate only)'
                        )}
                      </h4>
                      <span className="font-ticket font-semibold text-ink">
                        {t('admin.users.totalComplaints', 'Total complaints')}:{' '}
                        {userDetail.totalComplaints ?? 0}
                      </span>
                    </div>
                    {countEntries.length === 0 ? (
                      <p className="text-xs text-ink-muted">
                        {t('admin.users.noComplaints', 'No complaint records found.')}
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {countEntries.map(([stKey, cnt]) => (
                          <div
                            key={stKey}
                            className="flex items-center justify-between rounded-md border border-border px-2.5 py-1.5 text-xs"
                          >
                            <span className="text-ink-muted">{stKey}</span>
                            <span className="font-ticket font-semibold text-ink">{cnt}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Recent admin actions on this user */}
                  <section className="space-y-2">
                    <h4 className="text-xs font-bold text-ink">
                      {t('admin.users.recentActionsTitle', 'Recent admin actions on this account')}
                    </h4>
                    {(recentAudit?.content ?? []).length === 0 ? (
                      <p className="text-xs text-ink-muted">
                        {t(
                          'admin.users.noRecentActions',
                          'No admin actions recorded for this account yet.'
                        )}
                      </p>
                    ) : (
                      <ul className="divide-y divide-border rounded-md border border-border text-xs">
                        {(recentAudit?.content ?? []).map((entry) => (
                          <li key={entry.id} className="space-y-0.5 p-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-ticket font-semibold text-ink">
                                {entry.action}
                              </span>
                              <span className="font-ticket text-ink-muted">
                                {entry.createdAt
                                  ? new Date(entry.createdAt).toLocaleString()
                                  : '-'}
                              </span>
                            </div>
                            {entry.reason && <div className="text-ink">{entry.reason}</div>}
                            <div className="text-[11px] text-ink-muted">
                              {entry.actorEmail ?? '-'}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </>
              )}
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Action Confirmation Dialog */}
      {activeDialog && (
        <Dialog
          open={Boolean(activeDialog)}
          onOpenChange={(open) => {
            if (!open) setActiveDialog(null);
          }}
          title={dialogMeta[activeDialog].title}
          description={dialogMeta[activeDialog].desc}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              actionMutation.mutate();
            }}
            className="space-y-4"
          >
            {activeDialog === 'reveal' && (
              <div className="flex items-start gap-2 rounded-md border border-amber-signal/45 bg-amber-bg p-3 text-xs text-amber-text">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {t(
                    'admin.users.revealNotice',
                    'Viewing full email and mobile details is recorded permanently in the admin audit log with your reason and IP.'
                  )}
                </span>
              </div>
            )}

            {activeDialog === 'anonymize' && (
              <div className="space-y-3">
                <div className="flex items-start gap-2 rounded-md border border-crimson/40 bg-crimson-bg p-3 text-xs text-crimson">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{dialogMeta.anonymize.desc}</span>
                </div>
                <Input
                  id="anonymize-phrase"
                  label={t('admin.users.confirmPhraseLabel', 'Type {{phrase}} to confirm', {
                    phrase: 'ANONYMIZE',
                  })}
                  value={confirmPhraseInput}
                  onChange={(e) => setConfirmPhraseInput(e.target.value)}
                  placeholder={t('admin.users.confirmPhrasePlaceholder', 'ANONYMIZE')}
                  required
                />
              </div>
            )}

            <Input
              id="user-action-reason"
              label={
                requiresReason
                  ? t('admin.users.reasonLabel', 'Audit reason (required, min 5 chars)')
                  : t('admin.users.reasonOptionalLabel', 'Audit reason (optional)')
              }
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              placeholder={t(
                'admin.users.reasonPlaceholder',
                'Explain why this administrative action is needed...'
              )}
              required={requiresReason}
            />

            {actionError && (
              <div
                role="alert"
                className="space-y-2 rounded-md border border-crimson/40 bg-crimson-bg p-3 text-xs text-crimson"
              >
                <p>{actionError}</p>
                {isConflictError && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => void refreshSelectedAndList()}
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('admin.reloadLatest', 'Reload the latest and re-apply')}
                  </Button>
                )}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setActiveDialog(null)}
              >
                {t('common.cancel', 'Cancel')}
              </Button>
              <Button
                type="submit"
                variant={dialogMeta[activeDialog].danger ? 'danger' : 'primary'}
                loading={actionMutation.isPending}
                disabled={reasonInvalid || phraseInvalid}
              >
                {dialogMeta[activeDialog].submitLabel}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
};
