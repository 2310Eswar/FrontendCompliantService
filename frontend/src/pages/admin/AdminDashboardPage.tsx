import React, { Suspense, lazy, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  CategoriesPanel,
  SlaPoliciesPanel,
  SystemAndAuditPanel,
} from './AdminConfigPanels';
import {
  DepartmentsPanel,
  OfficersPanel,
  WardsPanel,
} from './AdminMasterPanels';
import { AdminUsersPanel } from './AdminUsersPanel';

const AdminAnalyticsPage = lazy(() => import('./AdminAnalyticsPage'));

type AdminTab =
  | 'users'
  | 'departments'
  | 'officers'
  | 'wardsAndCategories'
  | 'sla'
  | 'settings'
  | 'audit'
  | 'analytics';

export const AdminDashboardPage: React.FC = () => {
  const { t } = useTranslation();
  const [tab, setTab] = useState<AdminTab>('users');

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: 'users', label: t('admin.tabs.users', 'Users') },
    { id: 'departments', label: t('admin.tabs.departments', 'Departments') },
    { id: 'officers', label: t('admin.tabs.officers', 'Officers') },
    {
      id: 'wardsAndCategories',
      label: t('admin.tabs.wardsAndCategories', 'Wards and categories'),
    },
    { id: 'sla', label: t('admin.tabs.sla', 'SLA policies') },
    { id: 'settings', label: t('admin.tabs.settings', 'Settings') },
    { id: 'audit', label: t('admin.tabs.audit', 'Audit log') },
    { id: 'analytics', label: t('admin.tabs.analytics', 'Analytics') },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 py-6">
      <div className="rounded-2xl border border-border bg-gradient-to-br from-surface via-surface to-brand-soft/30 p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {t('nav.adminPortal', 'Admin portal')}
          </h1>
          <span
            data-testid="super-admin-role-badge"
            className="inline-flex items-center gap-1.5 rounded-full border border-brand/35 bg-brand-soft px-3 py-1 text-xs font-semibold text-brand"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('nav.superAdmin', 'Super admin')}</span>
          </span>
        </div>
        <p className="mt-1.5 text-sm text-ink-muted">
          {t(
            'admin.subtitle',
            'Single super-admin console for user governance, officers, departments, wards, SLA policies, and audit logs.'
          )}
        </p>
      </div>

      <nav
        aria-label="Admin sections"
        className="flex flex-wrap gap-1.5 rounded-2xl border border-border bg-surface-muted/45 p-1.5 shadow-card backdrop-blur-sm"
      >
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`admin-tab-${item.id}`}
              onClick={() => setTab(item.id)}
              className={`min-h-[40px] rounded-xl px-4 text-xs font-semibold transition-all duration-150 ${
                active
                  ? 'bg-brand text-brand-fg shadow-sm'
                  : 'text-ink-muted hover:bg-surface/80 hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {tab === 'users' && <AdminUsersPanel />}
      {tab === 'departments' && <DepartmentsPanel />}
      {tab === 'officers' && <OfficersPanel />}
      {tab === 'wardsAndCategories' && (
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="text-base font-bold text-ink">{t('admin.tabs.wards', 'Wards')}</h2>
            <WardsPanel />
          </section>
          <section className="space-y-3 border-t border-border pt-6">
            <h2 className="text-base font-bold text-ink">
              {t('admin.tabs.categories', 'Categories')}
            </h2>
            <CategoriesPanel />
          </section>
        </div>
      )}
      {tab === 'sla' && <SlaPoliciesPanel />}
      {tab === 'settings' && <SystemAndAuditPanel section="settings" />}
      {tab === 'audit' && <SystemAndAuditPanel section="audit" />}
      {tab === 'analytics' && (
        <Suspense fallback={<Skeleton className="h-72 w-full" />}>
          <AdminAnalyticsPage />
        </Suspense>
      )}
    </div>
  );
};
export default AdminDashboardPage;
