import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Clock, FilePlus2, HelpCircle, MapPin, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export const LandingPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [token, setToken] = useState('');

  const handleTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = token.trim();
    if (cleaned) {
      navigate(`/track/${encodeURIComponent(cleaned)}`);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-10 py-10">
      <section className="rounded-lg border border-border bg-surface p-6 sm:p-10">
        <div className="max-w-2xl space-y-4">
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {t('public.heroTitle', 'Report civic issues and track every SLA deadline.')}
          </h1>
          <p className="text-base text-ink-muted">
            {t(
              'public.heroSubtitle',
              'Pin street lighting, road, water, or sanitation issues in your ward with transparent escalation timelines.'
            )}
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/citizen/report">
              <Button variant="primary">
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                {t('citizen.reportIssueCta', 'Report an issue')}
              </Button>
            </Link>
            <Link to="/public/sla-report">
              <Button variant="secondary">
                {t('public.viewSlaReport', 'Public SLA report')}
              </Button>
            </Link>
            <Link to="/help">
              <Button variant="ghost">
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
                {t('public.helpLink', 'Help & privacy')}
              </Button>
            </Link>
          </div>
        </div>

        <form onSubmit={handleTrack} className="mt-8 flex max-w-md items-end gap-2 border-t border-border pt-6">
          <div className="flex-1">
            <Input
              id="landing-track-token"
              label={t('public.trackComplaintLabel', 'Track a complaint by token')}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="demo-track-1"
            />
          </div>
          <Button type="submit" variant="secondary">
            <Search className="h-4 w-4" aria-hidden="true" />
            {t('public.trackButton', 'Track')}
          </Button>
        </form>
      </section>

      <section aria-label={t('public.howItWorksTitle', 'How it works')} className="space-y-4">
        <h2 className="text-lg font-bold text-ink">
          {t('public.howItWorksTitle', 'How it works')}
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-surface p-5 space-y-2">
            <MapPin className="h-5 w-5 text-brand" aria-hidden="true" />
            <h3 className="text-sm font-bold text-ink">
              {t('public.step1Title', '1. Pin & submit')}
            </h3>
            <p className="text-xs text-ink-muted">
              {t(
                'public.step1Desc',
                'Choose a category, confirm the map pin, and attach up to 3 photos.'
              )}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-5 space-y-2">
            <Clock className="h-5 w-5 text-amber-signal" aria-hidden="true" />
            <h3 className="text-sm font-bold text-ink">
              {t('public.step2Title', '2. Automatic SLA routing')}
            </h3>
            <p className="text-xs text-ink-muted">
              {t(
                'public.step2Desc',
                'Your report routes to the ward officer with live 75% and 90% escalation timers.'
              )}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-5 space-y-2">
            <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
            <h3 className="text-sm font-bold text-ink">
              {t('public.step3Title', '3. Verified resolution')}
            </h3>
            <p className="text-xs text-ink-muted">
              {t(
                'public.step3Desc',
                'Officers must upload an AFTER photo before resolving; you can confirm closure or reopen.'
              )}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
export default LandingPage;
