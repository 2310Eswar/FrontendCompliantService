import React, { useMemo, useState } from 'react';
import { Download, QrCode, RefreshCw, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { Schemas } from '@/api/typedApi';
import { Button } from '@/components/ui/Button';
import {
  computeQrCells,
  downloadComplaintReceipt,
  downloadFullComplaintDetail,
  getReceiptLabels,
} from '@/utils/complaintReceipt';

export interface AiSuggestionSlotProps {
  visible?: boolean;
  suggestedCategory?: string;
  suggestedPriority?: string;
  explanation?: string;
  onConfirm?: () => void;
  onReject?: () => void;
  onEdit?: () => void;
}

/**
 * Reserved AI suggestion slot for Report Issue (hidden until a backend endpoint exists).
 */
export const AiSuggestionSlot: React.FC<AiSuggestionSlotProps> = ({
  visible = false,
  suggestedCategory,
  suggestedPriority,
  explanation,
  onConfirm,
  onReject,
  onEdit,
}) => {
  const { t } = useTranslation();
  if (!visible) return null;

  return (
    <div className="rounded-lg border border-brand/35 bg-brand-soft/40 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-brand">
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        <span>{t('citizen.aiSuggestionTitle', 'Suggested classification')}</span>
      </div>
      <div className="mt-2 grid gap-2 text-xs text-ink sm:grid-cols-2">
        <div>
          <span className="text-ink-muted">{t('citizen.category', 'Category')}: </span>
          <span className="font-semibold">{suggestedCategory}</span>
        </div>
        <div>
          <span className="text-ink-muted">{t('citizen.priority', 'Priority')}: </span>
          <span className="font-semibold">{suggestedPriority}</span>
        </div>
      </div>
      {explanation && <p className="mt-2 text-xs text-ink-muted">{explanation}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="primary" onClick={onConfirm}>
          {t('common.confirm', 'Confirm')}
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={onEdit}>
          {t('common.edit', 'Edit')}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onReject}>
          {t('common.reject', 'Dismiss')}
        </Button>
      </div>
    </div>
  );
};

/**
 * Reserved QR block on Complaint Detail (display, download full receipt with code, regenerate).
 */
export const QrCodeSlot: React.FC<{
  ticketNo: string;
  complaint?: Schemas['ComplaintDetailDto'];
}> = ({ ticketNo, complaint }) => {
  const { t, i18n } = useTranslation();
  const [nonce, setNonce] = useState(0);
  const [downloading, setDownloading] = useState(false);

  const cells = useMemo(() => computeQrCells(ticketNo, nonce), [ticketNo, nonce]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const options = { lang: i18n.language, labels: getReceiptLabels(t, i18n.language) };
      if (complaint) {
        await downloadFullComplaintDetail(complaint, { ...options, qrNonce: nonce });
      } else {
        downloadComplaintReceipt({ ticketNo, qrNonce: nonce }, options);
      }
      toast.success(t('detail.downloadedNotice', 'Full complaint record downloaded.'));
    } catch {
      toast.error(t('errors.generic', 'Unable to download complaint details.'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <QrCode className="h-4 w-4 text-brand" aria-hidden="true" />
          <span>{t('citizen.qrTitle', 'Ticket verification code')}</span>
        </div>
        <span className="font-ticket text-xs text-ink-muted">{ticketNo}</span>
      </div>
      <p className="mt-1 text-xs text-ink-muted">
        {t(
          'citizen.qrSubtitle',
          'Downloads the complete complaint record (overview, location, SLA, photos, timeline, and verification code).'
        )}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <svg
          width="84"
          height="84"
          viewBox="0 0 70 70"
          role="img"
          aria-label={t('citizen.qrAria', 'Ticket code for {{ticket}}', { ticket: ticketNo })}
          className="rounded border border-border bg-white p-1.5"
        >
          <rect width="70" height="70" fill="#ffffff" />
          {cells.map((filled, idx) =>
            filled ? (
              <rect
                key={idx}
                x={(idx % 7) * 10}
                y={Math.floor(idx / 7) * 10}
                width="9"
                height="9"
                fill="#0F172A"
              />
            ) : null
          )}
        </svg>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            loading={downloading}
            data-testid="qr-download-btn"
            onClick={() => void handleDownload()}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {t('citizen.qrDownload', 'Download full details')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setNonce((n) => n + 1)}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {t('citizen.qrRegenerate', 'Regenerate')}
          </Button>
        </div>
      </div>
    </section>
  );
};
