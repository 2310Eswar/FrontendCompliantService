import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  MapPin,
  MessageSquare,
  RotateCcw,
  Send,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { typedApi } from '@/api/typedApi';
import { useLiveComplaint } from '@/hooks/useLiveQueries';
import { parseApiError } from '@/utils/apiError';
import { compressImageToWebp, MAX_IMAGE_BYTES, MAX_IMAGE_FILES } from '@/utils/imageCompress';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SLARing } from '@/components/ui/SLARing';
import { EscalationLadder } from '@/components/ui/EscalationLadder';
import { Timeline } from '@/components/ui/Timeline';
import { AuthBlobImage } from '@/components/ui/AuthBlobImage';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Skeleton } from '@/components/ui/Skeleton';

const ReportLocationMap = lazy(() => import('@/components/map/ReportLocationMap'));

export const OfficerWorkspacePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const { data: complaint, isLoading, isError, refetch } = useLiveComplaint(id, 'officer');

  const [remarks, setRemarks] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [commentVis, setCommentVis] = useState<'PUBLIC' | 'INTERNAL'>('INTERNAL');
  const [uploadingAfter, setUploadingAfter] = useState(false);

  const [assignMode, setAssignMode] = useState<'ASSIGN' | 'REASSIGN' | null>(null);
  const [targetOfficerId, setTargetOfficerId] = useState('');
  const [assignRemarks, setAssignRemarks] = useState('');
  const [selectedVisibleAfterIds, setSelectedVisibleAfterIds] = useState<string[] | null>(null);

  const allowed = new Set(complaint?.allowedActions ?? []);
  const blocked = complaint?.blockedReasons ?? {};
  const canPublicComment = allowed.has('COMMENT_PUBLIC') || allowed.has('PUBLISH_UPDATE');
  const canInternalNote = allowed.has('COMMENT_INTERNAL') || allowed.has('ADD_INTERNAL_NOTE');

  useEffect(() => {
    if (!canPublicComment && canInternalNote && commentVis !== 'INTERNAL') {
      setCommentVis('INTERNAL');
    } else if (canPublicComment && !canInternalNote && commentVis !== 'PUBLIC') {
      setCommentVis('PUBLIC');
    }
  }, [canPublicComment, canInternalNote, commentVis]);

  const { data: candidates } = useQuery({
    queryKey: ['reassignment-candidates', id, complaint?.status, complaint?.version],
    enabled: Boolean(id) && Boolean(assignMode) && (allowed.has('ASSIGN') || allowed.has('REASSIGN')),
    queryFn: () =>
      typedApi.get('/api/officer/reassignment-candidates', {
        query: { complaintId: id! },
      }),
  });

  useEffect(() => {
    if (!assignMode || !candidates || candidates.length === 0) return;
    setTargetOfficerId((prev) => {
      if (prev && candidates.some((c) => c.id === prev)) return prev;
      const suggested = candidates.find((c) => c.suggested);
      return suggested?.id ?? candidates[0]?.id ?? '';
    });
  }, [assignMode, candidates]);

  const invalidateQueues = () => {
    void queryClient.invalidateQueries({ queryKey: ['officer-queue'] });
    void queryClient.invalidateQueries({ queryKey: ['officer-dashboard-summary'] });
    void queryClient.invalidateQueries({ queryKey: ['reassignment-candidates', id] });
  };

  type TransitionActionType =
    | 'ACCEPT'
    | 'COMPLETE_WORK'
    | 'FORWARD_TO_HEAD'
    | 'APPROVE_RESOLUTION'
    | 'RETURN_FOR_REWORK'
    | 'PUBLISH_UPDATE'
    | 'SEND_INFO_REQUEST'
    | 'FLAG_NEEDS_INFO'
    | 'REJECT';

  const transitionMutation = useMutation({
    mutationFn: async (action: TransitionActionType) => {
      if (!id) throw new Error('Missing ID');
      const clean = remarks.trim();
      const version = complaint?.version;
      switch (action) {
        case 'ACCEPT':
          return typedApi.post('/api/officer/complaints/{id}/accept', {
            pathParams: { id },
            body: { remarks: clean || undefined, version },
          });
        case 'COMPLETE_WORK':
          return typedApi.post('/api/officer/complaints/{id}/complete', {
            pathParams: { id },
            body: { completionReport: clean, version },
          });
        case 'FORWARD_TO_HEAD':
          return typedApi.post('/api/officer/complaints/{id}/forward-to-head', {
            pathParams: { id },
            body: { remarks: clean, version },
          });
        case 'APPROVE_RESOLUTION': {
          const afterIds = (complaint?.attachments ?? [])
            .filter((a) => a.attachmentType === 'AFTER' && a.id)
            .map((a) => a.id!);
          const visibleAttachmentIds =
            selectedVisibleAfterIds !== null ? selectedVisibleAfterIds : afterIds;
          return typedApi.post('/api/officer/complaints/{id}/approve-resolution', {
            pathParams: { id },
            body: {
              remarks: clean,
              visibleAttachmentIds: visibleAttachmentIds.length > 0 ? visibleAttachmentIds : undefined,
              version,
            },
          });
        }
        case 'RETURN_FOR_REWORK':
          return typedApi.post('/api/officer/complaints/{id}/return-for-rework', {
            pathParams: { id },
            body: { remarks: clean, version },
          });
        case 'PUBLISH_UPDATE':
          return typedApi.post('/api/officer/complaints/{id}/publish-update', {
            pathParams: { id },
            body: { message: clean, version },
          });
        case 'SEND_INFO_REQUEST':
          return typedApi.post('/api/officer/complaints/{id}/send-info-request', {
            pathParams: { id },
            body: { message: clean, version },
          });
        case 'FLAG_NEEDS_INFO':
          return typedApi.post('/api/officer/complaints/{id}/flag-needs-info', {
            pathParams: { id },
            body: { message: clean, version },
          });
        case 'REJECT':
          return typedApi.post('/api/officer/complaints/{id}/reject', {
            pathParams: { id },
            body: { remarks: clean, version },
          });
      }
    },
    onSuccess: () => {
      setRemarks('');
      setSelectedVisibleAfterIds(null);
      toast.success(t('officer.actionApplied', 'Status updated'));
      void refetch();
      invalidateQueues();
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      if (parsed.isConflict) void refetch();
      toast.error(parsed.message);
    },
  });

  const assignMutation = useMutation({
    mutationFn: async () => {
      if (!id || !assignMode) throw new Error('Missing assignment state');
      const cleanReason = assignRemarks.trim();
      if (assignMode === 'ASSIGN') {
        return typedApi.post('/api/officer/complaints/{id}/assign', {
          pathParams: { id },
          body: {
            targetOfficerId,
            reason: cleanReason || undefined,
            version: complaint?.version,
          },
        });
      }
      return typedApi.post('/api/officer/complaints/{id}/reassign', {
        pathParams: { id },
        body: {
          targetOfficerId,
          remarks: cleanReason,
          version: complaint?.version,
        },
      });
    },
    onSuccess: () => {
      const mode = assignMode;
      setAssignMode(null);
      setTargetOfficerId('');
      setAssignRemarks('');
      toast.success(
        mode === 'ASSIGN'
          ? t('officer.assignSuccess', 'Complaint assigned successfully')
          : t('officer.reassignedSuccess', 'Complaint reassigned')
      );
      void refetch();
      invalidateQueues();
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      if (parsed.isConflict) void refetch();
      toast.error(parsed.message);
    },
  });

  const commentMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error('Missing ID');
      return typedApi.post('/api/complaints/{id}/comments', {
        pathParams: { id },
        body: { body: commentBody.trim(), visibility: commentVis },
      });
    },
    onSuccess: () => {
      setCommentBody('');
      toast.success(t('detail.commentAdded', 'Comment posted'));
      void refetch();
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      toast.error(parsed.message);
    },
  });

  const handleAfterUpload = async (fileList: FileList | null) => {
    if (!id || !fileList || fileList.length === 0) return;
    setUploadingAfter(true);
    try {
      const files: File[] = [];
      for (const raw of Array.from(fileList).slice(0, MAX_IMAGE_FILES)) {
        const compressed = await compressImageToWebp(raw);
        if (compressed.size > MAX_IMAGE_BYTES) {
          throw new Error(t('report.fileTooLarge', 'Each photo must be under 5 MB.'));
        }
        files.push(compressed);
      }
      await typedApi.uploadOfficerAttachments(id, files, 'AFTER');
      toast.success(t('officer.afterPhotoUploaded', 'After photo uploaded'));
      void refetch();
    } catch (err) {
      const parsed = parseApiError(err, t('errors.generic'));
      toast.error(parsed.message);
    } finally {
      setUploadingAfter(false);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 py-6">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (isError || !complaint) {
    return (
      <div className="mx-auto max-w-lg py-12 text-center">
        <p className="text-sm font-medium text-crimson">{t('errors.generic')}</p>
        <Button type="button" variant="secondary" className="mt-4" onClick={() => void refetch()}>
          {t('common.retry', 'Retry')}
        </Button>
      </div>
    );
  }

  const timelineItems = (complaint.timeline ?? []).map((item) => ({
    id: item.id ?? `${item.createdAt}-${item.toStatus}`,
    fromStatus: item.fromStatus ?? null,
    toStatus: item.toStatus ?? 'SUBMITTED',
    actorRoleLabel: item.actorRoleLabel ?? t('detail.systemActor', 'System'),
    remarks: item.remarks ?? null,
    createdAt: item.createdAt ?? '',
  }));

  const missingAfterPhoto =
    blocked.COMPLETE_WORK === 'MISSING_AFTER_PHOTO' ||
    blocked.FORWARD_TO_HEAD === 'MISSING_AFTER_PHOTO' ||
    blocked.APPROVE_RESOLUTION === 'MISSING_AFTER_PHOTO' ||
    blocked.RESOLVE === 'MISSING_AFTER_PHOTO';
  const missingReport =
    blocked.APPROVE_RESOLUTION === 'MISSING_REPORT' ||
    blocked.FORWARD_TO_HEAD === 'MISSING_REPORT';
  const afterAttachments = (complaint.attachments ?? []).filter(
    (a) => a.attachmentType === 'AFTER' && a.id
  );
  const canShowApprove =
    allowed.has('APPROVE_RESOLUTION') ||
    allowed.has('RESOLVE') ||
    Boolean(blocked.APPROVE_RESOLUTION) ||
    Boolean(blocked.RESOLVE);
  const canShowCompleteWork =
    allowed.has('COMPLETE_WORK') || Boolean(blocked.COMPLETE_WORK);
  const canShowForwardToHead =
    allowed.has('FORWARD_TO_HEAD') || Boolean(blocked.FORWARD_TO_HEAD);
  const canShowSendInfo =
    allowed.has('SEND_INFO_REQUEST') || allowed.has('REQUEST_INFO');
  const assignButtonLabel =
    complaint.status === 'WARD_ASSIGNED'
      ? t('officer.actions.assignToFieldOfficer', 'Assign to Field Officer')
      : t('officer.actions.assignToWardHead', 'Assign to Ward Head');
  const completeWorkLabel = complaint.wardHeadId
    ? t('officer.actions.completeWork', 'Submit update to Ward Head')
    : t('officer.actions.completeWorkDirect', 'Submit for review');

  return (
    <div className="mx-auto max-w-5xl space-y-6 py-6">
      <div>
        <Link
          to="/officer"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t('officer.backToQueue', 'Back to queue')}</span>
        </Link>
      </div>

      {/* Header */}
      <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-ticket text-xl font-bold text-ink">{complaint.ticketNo}</h1>
              {complaint.status && <StatusBadge status={complaint.status} />}
              {complaint.priority && (
                <span className="rounded border border-border px-2 py-0.5 font-ticket text-xs font-semibold text-ink">
                  {complaint.priority}
                </span>
              )}
            </div>
            <div className="text-base font-semibold text-ink">{complaint.categoryName}</div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
              <span>{t('officer.citizenLabel', 'Citizen')}</span>
              {complaint.wardName && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{complaint.wardName}</span>
                </span>
              )}
              {complaint.departmentName && <span>{complaint.departmentName}</span>}
              {complaint.photoLocationMatches !== undefined && (
                <span
                  className={`inline-flex items-center gap-1 font-medium ${
                    complaint.photoLocationMatches ? 'text-success' : 'text-amber-text'
                  }`}
                >
                  {complaint.photoLocationMatches ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {complaint.photoLocationMatches
                      ? t('officer.exifMatch', 'Photo GPS matches pin')
                      : t('officer.exifMismatch', 'Photo GPS unverified')}
                  </span>
                </span>
              )}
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

        <EscalationLadder
          currentLevel={complaint.escalationLevel ?? 0}
          finalBreached={Boolean(complaint.finalBreachAt)}
        />

        <div className="grid gap-3 border-t border-border pt-3 text-xs sm:grid-cols-2">
          <div className="rounded-md bg-surface-muted/50 px-3 py-2">
            <span className="font-medium text-ink-muted">
              {t('officer.wardHeadLabel', 'Ward Head')}:{' '}
            </span>
            <span className="font-semibold text-ink">
              {complaint.wardHeadName
                ? `${complaint.wardHeadName}${complaint.wardHeadDesignation ? ` (${complaint.wardHeadDesignation})` : ''}`
                : t('officer.notAssignedYet', 'Unassigned')}
            </span>
          </div>
          <div className="rounded-md bg-surface-muted/50 px-3 py-2">
            <span className="font-medium text-ink-muted">
              {t('officer.fieldOfficerLabel', 'Field Officer')}:{' '}
            </span>
            <span className="font-semibold text-ink">
              {complaint.assignedOfficerName
                ? `${complaint.assignedOfficerName}${complaint.assignedOfficerDesignation ? ` (${complaint.assignedOfficerDesignation})` : ''}`
                : t('officer.notAssignedYet', 'Unassigned')}
            </span>
          </div>
        </div>
      </section>

      {(complaint.completionReport || complaint.wardReviewNote) && (
        <section className="grid gap-4 rounded-lg border border-border bg-surface p-5 sm:grid-cols-2">
          {complaint.completionReport && (
            <div className="space-y-1">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                {t('officer.completionReportLabel', 'Field visit / completion report')}
              </h2>
              <p className="whitespace-pre-wrap text-sm text-ink">{complaint.completionReport}</p>
            </div>
          )}
          {complaint.wardReviewNote && (
            <div className="space-y-1">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                {t('officer.wardReviewNoteLabel', 'Ward Head review update')}
              </h2>
              <p className="whitespace-pre-wrap text-sm text-ink">{complaint.wardReviewNote}</p>
            </div>
          )}
        </section>
      )}

      {/* Server-driven action controls */}
      <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
        <h2 className="text-base font-semibold text-ink">
          {t('officer.workflowControls', 'Workflow actions')}
        </h2>

        {missingAfterPhoto && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-signal/50 bg-amber-bg p-3 text-xs font-medium text-amber-text"
          >
            <span>
              {t(
                'officer.missingAfterPhotoPrompt',
                'Upload at least one AFTER photo before submitting or approving resolution.'
              )}
            </span>
          </div>
        )}

        {missingReport && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-signal/50 bg-amber-bg p-3 text-xs font-medium text-amber-text"
          >
            <span>
              {t(
                'officer.missingReportPrompt',
                'Enter a field visit completion report before submitting or approving.'
              )}
            </span>
          </div>
        )}

        <textarea
          rows={3}
          maxLength={2000}
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder={t(
            'officer.remarksPlaceholder',
            'Enter field visit report, Ward Head review summary, rework feedback, public update, or remarks...'
          )}
          className="w-full rounded-md border border-border bg-surface p-3 text-sm text-ink"
        />

        {canShowApprove && afterAttachments.length > 0 && (
          <div className="rounded-md border border-border bg-surface-muted/40 p-3 space-y-2">
            <div className="text-xs font-medium text-ink-muted">
              {t('officer.visibleAfterPhotos', 'Photos visible to citizen upon approval')}
            </div>
            <div className="flex flex-wrap gap-3">
              {afterAttachments.map((att, idx) => {
                const currentSelection =
                  selectedVisibleAfterIds ?? afterAttachments.map((a) => a.id!);
                const checked = currentSelection.includes(att.id!);
                return (
                  <label key={att.id} className="inline-flex items-center gap-1.5 text-xs text-ink">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const base =
                          selectedVisibleAfterIds ?? afterAttachments.map((a) => a.id!);
                        if (e.target.checked) {
                          setSelectedVisibleAfterIds(Array.from(new Set([...base, att.id!])));
                        } else {
                          setSelectedVisibleAfterIds(base.filter((x) => x !== att.id!));
                        }
                      }}
                    />
                    <span>AFTER #{idx + 1}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          {allowed.has('ASSIGN') && (
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                setTargetOfficerId('');
                setAssignRemarks('');
                setAssignMode('ASSIGN');
              }}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              {assignButtonLabel}
            </Button>
          )}

          {allowed.has('ACCEPT') && (
            <Button
              type="button"
              variant="primary"
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('ACCEPT')}
            >
              {t('officer.actions.accept', 'Accept')}
            </Button>
          )}

          {allowed.has('UPLOAD_AFTER_PHOTO') && (
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-border bg-surface-muted px-3.5 text-sm font-medium text-ink hover:border-border-strong">
              <Camera className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>
                {uploadingAfter
                  ? t('officer.uploadingAfter', 'Uploading...')
                  : t('officer.uploadAfterPhoto', 'Upload AFTER photo')}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={uploadingAfter}
                onChange={(e) => void handleAfterUpload(e.target.files)}
                className="sr-only"
              />
            </label>
          )}

          {canShowCompleteWork && (
            <Button
              type="button"
              variant="primary"
              disabled={!allowed.has('COMPLETE_WORK') || remarks.trim().length < 3}
              title={blocked.COMPLETE_WORK}
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('COMPLETE_WORK')}
            >
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              {completeWorkLabel}
            </Button>
          )}

          {canShowForwardToHead && (
            <Button
              type="button"
              variant="primary"
              disabled={!allowed.has('FORWARD_TO_HEAD') || remarks.trim().length < 3}
              title={blocked.FORWARD_TO_HEAD}
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('FORWARD_TO_HEAD')}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {t('officer.actions.forwardToHead', 'Update Department Head')}
            </Button>
          )}

          {canShowApprove && (
            <Button
              type="button"
              variant="primary"
              disabled={
                (!allowed.has('APPROVE_RESOLUTION') && !allowed.has('RESOLVE')) ||
                remarks.trim().length < 3
              }
              title={blocked.APPROVE_RESOLUTION ?? blocked.RESOLVE}
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('APPROVE_RESOLUTION')}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {t('officer.actions.approveResolution', 'Approve & resolve')}
            </Button>
          )}

          {allowed.has('RETURN_FOR_REWORK') && (
            <Button
              type="button"
              variant="secondary"
              disabled={remarks.trim().length < 3}
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('RETURN_FOR_REWORK')}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {t('officer.actions.returnForRework', 'Return for rework')}
            </Button>
          )}

          {allowed.has('PUBLISH_UPDATE') && (
            <Button
              type="button"
              variant="secondary"
              disabled={remarks.trim().length < 3}
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('PUBLISH_UPDATE')}
            >
              {t('officer.actions.publishUpdate', 'Publish citizen update')}
            </Button>
          )}

          {canShowSendInfo && (
            <Button
              type="button"
              variant="secondary"
              disabled={remarks.trim().length < 3}
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('SEND_INFO_REQUEST')}
            >
              {t('officer.actions.requestInfo', 'Request info')}
            </Button>
          )}

          {allowed.has('FLAG_NEEDS_INFO') && (
            <Button
              type="button"
              variant="secondary"
              disabled={remarks.trim().length < 3}
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('FLAG_NEEDS_INFO')}
            >
              {t('officer.actions.flagNeedsInfo', 'Flag clarification needed')}
            </Button>
          )}

          {allowed.has('REASSIGN') && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setTargetOfficerId('');
                setAssignRemarks('');
                setAssignMode('REASSIGN');
              }}
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              {t('officer.actions.reassign', 'Reassign')}
            </Button>
          )}

          {allowed.has('REJECT') && (
            <Button
              type="button"
              variant="danger"
              disabled={remarks.trim().length < 3}
              loading={transitionMutation.isPending}
              onClick={() => transitionMutation.mutate('REJECT')}
            >
              {t('officer.actions.reject', 'Reject')}
            </Button>
          )}
        </div>
      </section>

      {/* Location Map + Description & Photos */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-surface p-5 space-y-3">
          <h2 className="text-base font-semibold text-ink">
            {t('report.steps.location', 'Location')}
          </h2>
          {complaint.latitude !== undefined && complaint.longitude !== undefined && (
            <Suspense fallback={<Skeleton className="h-64 w-full" />}>
              <ReportLocationMap
                latitude={complaint.latitude}
                longitude={complaint.longitude}
                interactive={false}
                heightClassName="h-64"
              />
            </Suspense>
          )}
          <div className="text-xs text-ink-muted">
            {complaint.address && <div>{complaint.address}</div>}
          </div>
        </section>

        <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
          <h2 className="text-base font-semibold text-ink">
            {t('detail.descriptionHeading', 'Description')}
          </h2>
          <p className="whitespace-pre-wrap text-sm text-ink">{complaint.description}</p>
          {(complaint.attachments ?? []).length > 0 && id && (
            <div className="flex flex-wrap gap-3 pt-2">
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
          )}
        </section>
      </div>

      {/* Comments (PUBLIC + INTERNAL) */}
      <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-brand" aria-hidden="true" />
          <h2 className="text-base font-semibold text-ink">
            {t('detail.commentsHeading', 'Comments')}
          </h2>
        </div>

        {(complaint.comments ?? []).length === 0 ? (
          <p className="text-xs text-ink-muted">{t('detail.noComments', 'No comments yet.')}</p>
        ) : (
          <ul className="space-y-3">
            {(complaint.comments ?? []).map((c) => {
              const isInternal = c.visibility === 'INTERNAL';
              return (
                <li
                  key={c.id}
                  className={`rounded-md border p-3 ${
                    isInternal
                      ? 'border-amber-signal/50 bg-amber-bg/60'
                      : 'border-border bg-surface-muted/40'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                      {isInternal && <Lock className="h-3 w-3 text-amber-text" aria-hidden="true" />}
                      <span>{c.authorRoleLabel}</span>
                      <span className="rounded border border-border px-1.5 py-0.5 font-ticket text-[10px]">
                        {c.visibility ?? 'PUBLIC'}
                      </span>
                    </span>
                    {c.createdAt && <time>{new Date(c.createdAt).toLocaleString()}</time>}
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{c.message}</p>
                </li>
              );
            })}
          </ul>
        )}

        {(canPublicComment || canInternalNote) && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (commentBody.trim()) commentMutation.mutate();
            }}
            className="space-y-2 pt-2"
          >
            <div className="flex flex-wrap gap-2">
              {canPublicComment && (
                <Button
                  type="button"
                  size="sm"
                  variant={commentVis === 'PUBLIC' ? 'primary' : 'secondary'}
                  onClick={() => setCommentVis('PUBLIC')}
                >
                  {t('officer.publicComment', 'Public')}
                </Button>
              )}
              {canInternalNote && (
                <Button
                  type="button"
                  size="sm"
                  variant={commentVis === 'INTERNAL' ? 'primary' : 'secondary'}
                  onClick={() => setCommentVis('INTERNAL')}
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('officer.internalNote', 'Internal note')}
                </Button>
              )}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                maxLength={1000}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder={t('detail.commentPlaceholder', 'Add a comment...')}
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
            </div>
          </form>
        )}
      </section>

      {/* Timeline */}
      <section className="rounded-lg border border-border bg-surface p-5">
        <h2 className="mb-4 text-base font-semibold text-ink">
          {t('detail.timelineHeading', 'Activity timeline')}
        </h2>
        <Timeline items={timelineItems} />
      </section>

      {/* Assign / Reassign Dialog */}
      <Dialog
        open={Boolean(assignMode)}
        onOpenChange={(open) => {
          if (!open) setAssignMode(null);
        }}
        title={
          assignMode === 'ASSIGN'
            ? assignButtonLabel
            : t('officer.actions.reassign', 'Reassign complaint')
        }
        description={complaint.ticketNo}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!targetOfficerId) return;
            if (assignMode === 'REASSIGN' && assignRemarks.trim().length < 3) return;
            assignMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-muted">
              {t('officer.selectCandidate', 'Select eligible officer')}
            </label>
            <select
              required
              value={targetOfficerId}
              onChange={(e) => setTargetOfficerId(e.target.value)}
              className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
            >
              <option value="">{t('officer.chooseOfficer', 'Choose an officer...')}</option>
              {(candidates ?? []).map((cand) => {
                const roleTag =
                  cand.level === 1
                    ? t('sla.levels.L1', 'Ward Head')
                    : t('sla.levels.L0', 'Field Officer');
                const wardTag = cand.wardName ? ` · ${cand.wardName}` : '';
                const matchTag = cand.wardMatch
                  ? ` [${t('officer.wardMatchBadge', 'Ward match')}]`
                  : '';
                return (
                  <option key={cand.id} value={cand.id}>
                    {cand.displayName} ({roleTag} · L{cand.level}
                    {wardTag}
                    {matchTag}, {cand.openComplaintCount ?? 0} open)
                  </option>
                );
              })}
            </select>
          </div>
          <textarea
            rows={2}
            required={assignMode === 'REASSIGN'}
            minLength={assignMode === 'REASSIGN' ? 3 : undefined}
            maxLength={1000}
            value={assignRemarks}
            onChange={(e) => setAssignRemarks(e.target.value)}
            placeholder={
              assignMode === 'ASSIGN'
                ? t('officer.assignReasonPlaceholder', 'Optional delegation instructions...')
                : t('officer.reassignRemarksPlaceholder', 'Reason for reassignment...')
            }
            className="w-full rounded-md border border-border bg-surface p-3 text-sm text-ink"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setAssignMode(null)}>
              {t('common.back', 'Back')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={
                !targetOfficerId || (assignMode === 'REASSIGN' && assignRemarks.trim().length < 3)
              }
              loading={assignMutation.isPending}
            >
              {assignMode === 'ASSIGN'
                ? t('officer.actions.assign', 'Assign')
                : t('officer.actions.reassign', 'Reassign')}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};
export default OfficerWorkspacePage;
