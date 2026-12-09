import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Link2,
  MapPin,
  MessageSquare,
  RotateCcw,
  Send,
  Star,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { api } from '@/api/client';
import { typedApi } from '@/api/typedApi';
import { isMockGroupEnabled } from '@/api/mockConfig';
import { useLiveComplaint } from '@/hooks/useLiveQueries';
import { parseApiError } from '@/utils/apiError';
import { downloadFullComplaintDetail, getReceiptLabels } from '@/utils/complaintReceipt';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SLARing } from '@/components/ui/SLARing';
import { EscalationLadder } from '@/components/ui/EscalationLadder';
import { Timeline } from '@/components/ui/Timeline';
import { AuthBlobImage } from '@/components/ui/AuthBlobImage';
import { MockBadge } from '@/components/ui/MockBadge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { QrCodeSlot } from '@/components/citizen/ReservedSlots';
import { mockComplaintOverrides, mockFeedbackState } from '@/mocks/mockStore';

export const ComplaintDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();

  const { data: complaint, isLoading, isError, refetch } = useLiveComplaint(id, 'citizen');

  const [commentBody, setCommentBody] = useState('');
  const [infoReply, setInfoReply] = useState('');
  const [rating, setRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [downloading, setDownloading] = useState(false);

  const commentMutation = useMutation({
    mutationFn: async (body: string) => {
      if (!id) throw new Error('Missing ID');
      return typedApi.post('/api/complaints/{id}/comments', {
        pathParams: { id },
        body: { body, visibility: 'PUBLIC' },
      });
    },
    onSuccess: () => {
      setCommentBody('');
      setInfoReply('');
      toast.success(t('detail.commentAdded', 'Comment posted'));
      void refetch();
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      if (parsed.isConflict) {
        void refetch();
      }
      toast.error(parsed.message);
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error('Missing ID');
      await api.post(`/complaints/${encodeURIComponent(id)}/feedback`, {
        rating,
        comment: feedbackComment,
      });
    },
    onSuccess: () => {
      toast.success(t('detail.feedbackSaved', 'Thank you for your feedback'));
      void queryClient.invalidateQueries({ queryKey: ['complaint-detail', 'citizen', id] });
    },
  });

  const closeMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error('Missing ID');
      await api.post(`/complaints/${encodeURIComponent(id)}/close`);
    },
    onSuccess: () => {
      toast.success(t('detail.closedSuccess', 'Complaint confirmed closed'));
      void queryClient.invalidateQueries({ queryKey: ['complaint-detail', 'citizen', id] });
    },
  });

  const reopenMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error('Missing ID');
      await api.post(`/complaints/${encodeURIComponent(id)}/reopen`, {
        reason: reopenReason,
      });
    },
    onSuccess: () => {
      setReopenReason('');
      toast.success(t('detail.reopenedSuccess', 'Complaint reopened'));
      void queryClient.invalidateQueries({ queryKey: ['complaint-detail', 'citizen', id] });
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 py-6">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (isError || !complaint) {
    return (
      <div className="mx-auto max-w-lg py-12 text-center">
        <p className="text-sm font-medium text-crimson">
          {t('errors.generic', 'Unable to load complaint details.')}
        </p>
        <Button type="button" variant="secondary" className="mt-4" onClick={() => void refetch()}>
          {t('common.retry', 'Retry')}
        </Button>
      </div>
    );
  }

  const allowedActions = new Set(complaint.allowedActions ?? []);
  const mockOverride = id ? mockComplaintOverrides.get(id) : undefined;
  const effectiveStatus = mockOverride?.status ?? complaint.status ?? 'SUBMITTED';
  const savedFeedback = id ? mockFeedbackState.get(id) : undefined;

  const timelineItems = (complaint.timeline ?? []).map((item) => ({
    id: item.id ?? `${item.createdAt}-${item.toStatus}`,
    fromStatus: item.fromStatus ?? null,
    toStatus: item.toStatus ?? 'SUBMITTED',
    actorRoleLabel: item.actorRoleLabel ?? t('detail.systemActor', 'System'),
    remarks: item.remarks ?? null,
    createdAt: item.createdAt ?? '',
  }));

  const publicComments = (complaint.comments ?? []).filter(
    (c) => !c.visibility || c.visibility === 'PUBLIC'
  );

  const handleDownloadFullDetails = async () => {
    setDownloading(true);
    try {
      await downloadFullComplaintDetail(complaint, {
        lang: i18n.language,
        labels: getReceiptLabels(t, i18n.language),
      });
      toast.success(t('detail.downloadedNotice', 'Full complaint record downloaded.'));
    } catch {
      toast.error(t('errors.generic', 'Unable to download complaint details.'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/citizen"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t('detail.backToMyComplaints', 'Back to my complaints')}</span>
        </Link>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          loading={downloading}
          data-testid="download-complaint-btn"
          onClick={() => void handleDownloadFullDetails()}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          {t('detail.downloadDetails', 'Download full details')}
        </Button>
      </div>

      {/* Header card */}
      <section className="rounded-lg border border-border bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-ticket text-xl font-bold text-ink">{complaint.ticketNo}</h1>
              <StatusBadge status={effectiveStatus} />
            </div>
            <div className="text-base font-semibold text-ink">{complaint.categoryName}</div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
              {complaint.wardName && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{complaint.wardName}</span>
                </span>
              )}
              {complaint.departmentName && <span>{complaint.departmentName}</span>}
              {complaint.address && <span>{complaint.address}</span>}
            </div>
          </div>

          {complaint.slaState && (
            <SLARing
              slaState={complaint.slaState}
              slaDueAt={complaint.slaDueAt}
              slaWindowSeconds={complaint.slaWindowSeconds}
              slaPausedAt={complaint.slaPausedAt}
              slaFraction={complaint.slaFraction}
              size="md"
            />
          )}
        </div>

        <div className="mt-4 border-t border-border pt-4">
          <EscalationLadder
            currentLevel={complaint.escalationLevel ?? 0}
            finalBreached={Boolean(complaint.finalBreachAt)}
          />
        </div>

        {complaint.merged && complaint.parentComplaintId && (
          <div className="mt-4 rounded-md border border-brand/35 bg-brand-soft/40 p-3 text-sm">
            <div className="inline-flex items-center gap-1.5 font-semibold text-brand">
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {t('detail.mergedParent', 'Linked to parent ticket {{ticket}}', {
                  ticket: complaint.parentTicketNo ?? '',
                })}
              </span>
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              {t('detail.mergedExplain', 'Status and resolution updates follow the parent ticket.')}
            </p>
            <Link
              to={`/citizen/complaints/${complaint.parentComplaintId}`}
              className="mt-2 inline-block text-xs font-semibold text-brand hover:underline"
            >
              {t('detail.openParentTicket', 'Open parent ticket')}
            </Link>
          </div>
        )}
      </section>

      {/* Reply to info request panel (server-driven via allowedActions) */}
      {allowedActions.has('REPLY_TO_INFO_REQUEST') && (
        <section
          data-testid="info-request-reply-panel"
          className="rounded-lg border border-amber-signal/60 bg-amber-bg p-5"
        >
          <h2 className="text-base font-bold text-amber-text">
            {t('detail.needMoreInfoTitle', 'We need more information')}
          </h2>
          <p className="mt-1 text-xs text-ink">
            {t(
              'detail.needMoreInfoSubtitle',
              'Reply below with the requested details. Submitting your reply will resume the SLA clock.'
            )}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (infoReply.trim()) commentMutation.mutate(infoReply.trim());
            }}
            className="mt-3 space-y-3"
          >
            <textarea
              rows={3}
              required
              maxLength={1000}
              value={infoReply}
              onChange={(e) => setInfoReply(e.target.value)}
              placeholder={t('detail.replyPlaceholder', 'Write your reply for the officer...')}
              className="w-full rounded-md border border-border bg-surface p-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
            <Button type="submit" variant="primary" loading={commentMutation.isPending}>
              <Send className="h-4 w-4" aria-hidden="true" />
              {t('detail.sendReplyButton', 'Send reply and resume SLA')}
            </Button>
          </form>
        </section>
      )}

      {/* Description & Photos */}
      <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
        <h2 className="text-base font-semibold text-ink">
          {t('detail.descriptionHeading', 'Description')}
        </h2>
        <p className="whitespace-pre-wrap text-sm text-ink">{complaint.description}</p>

        {(complaint.attachments ?? []).length > 0 && id && (
          <div className="space-y-2 pt-2">
            <h3 className="text-sm font-semibold text-ink">
              {t('detail.attachmentsHeading', 'Before & after photos')}
            </h3>
            <div className="flex flex-wrap gap-3">
              {(complaint.attachments ?? []).map((att) =>
                att.id ? (
                  <div key={att.id} className="space-y-1">
                    <AuthBlobImage
                      complaintId={id}
                      attachmentId={att.id}
                      alt={`${att.attachmentType ?? 'Photo'} attachment`}
                    />
                    <div className="font-ticket text-[11px] text-ink-muted">
                      {att.attachmentType}
                    </div>
                  </div>
                ) : null
              )}
            </div>
          </div>
        )}
      </section>

      {/* Feedback / Confirm closure / Reopen (RESOLVED only, feedback mock group) */}
      {effectiveStatus === 'RESOLVED' && isMockGroupEnabled('feedback') && (
        <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-ink">
              {t('detail.resolutionActionsTitle', 'Rate resolution or confirm closure')}
            </h2>
            <MockBadge group="feedback" />
          </div>

          {savedFeedback ? (
            <p className="text-sm text-success">
              {t('detail.feedbackRated', 'Rated {{rating}}/5 stars.', {
                rating: savedFeedback.rating,
              })}
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`${star} stars`}
                    className="min-h-[44px] min-w-[44px] rounded p-2 hover:bg-surface-muted"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        star <= rating
                          ? 'fill-amber-signal text-amber-signal'
                          : 'text-border-strong'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                value={feedbackComment}
                onChange={(e) => setFeedbackComment(e.target.value)}
                placeholder={t('detail.feedbackPlaceholder', 'Optional comment on resolution quality')}
                className="w-full rounded-md border border-border bg-surface p-2.5 text-sm text-ink"
              />
              <Button
                type="button"
                variant="secondary"
                loading={feedbackMutation.isPending}
                onClick={() => feedbackMutation.mutate()}
              >
                {t('detail.submitFeedback', 'Submit feedback')}
              </Button>
            </div>
          )}

          <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
            <Button
              type="button"
              variant="primary"
              loading={closeMutation.isPending}
              onClick={() => closeMutation.mutate()}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {t('detail.confirmClosure', 'Confirm closure')}
            </Button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (reopenReason.trim().length >= 5) reopenMutation.mutate();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                required
                minLength={5}
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder={t('detail.reopenPlaceholder', 'Reason to reopen...')}
                className="min-h-[44px] flex-1 rounded-md border border-border bg-surface px-3 text-sm text-ink"
              />
              <Button type="submit" variant="danger" loading={reopenMutation.isPending}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {t('detail.reopenButton', 'Reopen')}
              </Button>
            </form>
          </div>
        </section>
      )}

      {/* Timeline */}
      <section className="rounded-lg border border-border bg-surface p-5">
        <h2 className="mb-4 text-base font-semibold text-ink">
          {t('detail.timelineHeading', 'Activity timeline')}
        </h2>
        <Timeline items={timelineItems} />
      </section>

      {/* Public comments */}
      <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-brand" aria-hidden="true" />
          <h2 className="text-base font-semibold text-ink">
            {t('detail.commentsHeading', 'Comments')}
          </h2>
        </div>

        {publicComments.length === 0 ? (
          <p className="text-xs text-ink-muted">
            {t('detail.noComments', 'No comments yet.')}
          </p>
        ) : (
          <ul className="space-y-3">
            {publicComments.map((c) => (
              <li key={c.id} className="rounded-md border border-border bg-surface-muted/40 p-3">
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span className="font-semibold text-ink">{c.authorRoleLabel}</span>
                  {c.createdAt && (
                    <time>{new Date(c.createdAt).toLocaleString()}</time>
                  )}
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{c.message}</p>
              </li>
            ))}
          </ul>
        )}

        {allowedActions.has('COMMENT_PUBLIC') && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (commentBody.trim()) commentMutation.mutate(commentBody.trim());
            }}
            className="flex flex-col gap-2 pt-2 sm:flex-row"
          >
            <input
              type="text"
              maxLength={1000}
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder={t('detail.commentPlaceholder', 'Add a public comment...')}
              className="min-h-[44px] flex-1 rounded-md border border-border bg-surface px-3 text-sm text-ink"
            />
            <Button
              type="submit"
              variant="secondary"
              disabled={!commentBody.trim()}
              loading={commentMutation.isPending}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {t('detail.postComment', 'Post comment')}
            </Button>
          </form>
        )}
      </section>

      {complaint.ticketNo && <QrCodeSlot ticketNo={complaint.ticketNo} complaint={complaint} />}
    </div>
  );
};
export default ComplaintDetailPage;
