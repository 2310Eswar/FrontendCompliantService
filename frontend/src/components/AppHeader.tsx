import React, { Suspense, lazy } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Clock, Languages, LogOut, Monitor, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme, type ThemePreference } from '@/context/ThemeContext';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import { Button } from '@/components/ui/Button';

const NotificationsDrawer = lazy(() =>
  import('@/components/NotificationsDrawer').then((mod) => ({
    default: mod.NotificationsDrawer,
  }))
);

const THEME_CYCLE: ThemePreference[] = ['system', 'light', 'dark'];

export const AppHeader: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user, isAuthenticated, logout } = useAuth();
  const { preference, setPreference } = useTheme();
  const { data: publicSettings } = usePublicSettings();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const navLinkClass = (path: string) =>
    `inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors ${
      pathname.startsWith(path)
        ? 'bg-brand-soft text-brand font-semibold'
        : 'text-ink-muted hover:bg-surface-muted/80 hover:text-ink'
    }`;

  const toggleLanguage = () => {
    const next = i18n.language?.startsWith('ta') ? 'en' : 'ta';
    void i18n.changeLanguage(next);
  };

  const cycleTheme = () => {
    const idx = THEME_CYCLE.indexOf(preference);
    setPreference(THEME_CYCLE[(idx + 1) % THEME_CYCLE.length]);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const ThemeIcon = preference === 'dark' ? Moon : preference === 'light' ? Sun : Monitor;

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-fg"
      >
        {t('app.skipToContent')}
      </a>

      <header className="sticky top-0 z-30 border-b border-border/80 bg-surface/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex min-h-[42px] items-center gap-2.5 rounded-xl px-1.5 text-base font-bold tracking-tight text-ink transition-colors hover:text-brand"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-brand-hover text-brand-fg shadow-sm">
                <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <span>{t('app.title')}</span>
            </Link>

            {publicSettings?.demoTimingActive && (
              <span
                title={t('app.demoTimingTitle')}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-signal/45 bg-amber-bg px-2.5 py-0.5 text-xs font-semibold text-amber-text"
              >
                <Clock className="h-3.5 w-3.5 text-amber-signal" aria-hidden="true" />
                <span>{t('app.demoTiming')}</span>
              </span>
            )}
          </div>

          <nav
            aria-label="Primary navigation"
            className="flex flex-wrap items-center gap-1.5 text-sm"
          >
            <button
              type="button"
              onClick={cycleTheme}
              aria-label={`${t('theme.label')}: ${t(`theme.${preference}`)}`}
              title={`${t('theme.label')}: ${t(`theme.${preference}`)}`}
              data-testid="theme-toggle"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border/90 bg-surface/70 px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-border-strong hover:bg-surface-muted"
            >
              <ThemeIcon className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              <span className="hidden sm:inline">{t(`theme.${preference}`)}</span>
            </button>

            <button
              type="button"
              onClick={toggleLanguage}
              data-testid="lang-toggle"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border/90 bg-surface/70 px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-border-strong hover:bg-surface-muted"
            >
              <Languages className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              <span>{i18n.language?.startsWith('ta') ? 'English' : 'தமிழ்'}</span>
            </button>

            <Link
              to="/styleguide"
              className={navLinkClass('/styleguide')}
            >
              {t('nav.styleguide')}
            </Link>

            {isAuthenticated && user ? (
              <>
                <Suspense fallback={null}>
                  <NotificationsDrawer />
                </Suspense>
                {user.role === 'CITIZEN' && (
                  <Link
                    to="/citizen"
                    className={navLinkClass('/citizen')}
                  >
                    {t('nav.citizenPortal')}
                  </Link>
                )}
                {user.role === 'OFFICER' && (
                  <Link
                    to="/officer"
                    className={navLinkClass('/officer')}
                  >
                    {t('nav.officerPortal')}
                  </Link>
                )}
                {user.role === 'ADMIN' && (
                  <Link
                    to="/admin"
                    className={navLinkClass('/admin')}
                  >
                    <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[11px] font-semibold text-brand">
                      {t('nav.superAdmin', 'Super admin')}
                    </span>
                    <span>{t('nav.adminPortal')}</span>
                  </Link>
                )}
                <Link
                  to="/profile"
                  data-testid="profile-link"
                  className={navLinkClass('/profile')}
                >
                  {t('nav.profile', 'Profile')}
                </Link>
                <Link
                  to="/change-password"
                  className={navLinkClass('/change-password')}
                >
                  {t('nav.changePassword')}
                </Link>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleLogout}
                  data-testid="logout-btn"
                  leftIcon={<LogOut className="h-4 w-4" aria-hidden="true" />}
                  className="ml-1 min-h-[40px] rounded-xl px-3.5"
                >
                  {t('app.logout')}
                </Button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className={navLinkClass('/login')}
                >
                  {t('nav.login')}
                </Link>
                <Link
                  to="/register"
                  className="inline-flex min-h-[40px] items-center rounded-xl bg-brand px-4 text-xs font-semibold text-brand-fg shadow-sm transition-colors hover:bg-brand-hover"
                >
                  {t('nav.register')}
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
    </>
  );
};
