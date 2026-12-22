import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  ShieldCheck,
  ArrowRightLeft,
  ClipboardList,
  AlertTriangle,
  Tag,
  CheckSquare,
  CalendarClock,
  FileWarning
} from 'lucide-react';
import {
  approvalService,
  handoverService,
  checkoutService,
  governanceService,
  retrievalService,
  storageService,
  documentService
} from '../../services';
import { useAuth } from '../../context/AuthContext';

export const MyTasks = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [approvals, setApprovals] = useState([]);
  const [handovers, setHandovers] = useState([]);
  const [checkouts, setCheckouts] = useState([]);
  const [retentionAlerts, setRetentionAlerts] = useState([]);
  const [awaitingVerification, setAwaitingVerification] = useState([]);
  const [openRetrievals, setOpenRetrievals] = useState([]);
  const [relabelTasks, setRelabelTasks] = useState([]);
  const [overdueReviews, setOverdueReviews] = useState([]);
  const [missingDocs, setMissingDocs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTasks = async () => {
      try {
        setLoading(true);
        const checkoutParams = (user?.role === 'Admin' || user?.role === 'QA Manager')
          ? { status: 'Active' }
          : { user: user?._id, status: 'Active' };

        const [appRes, hndRes, chkRes, bucketRes, retRes, relRes, docRes, missRes] = await Promise.all([
          approvalService.getApprovals({ status: 'Pending' }).catch(() => ({ success: false })),
          handoverService.getHandovers({ myOnly: true, status: 'Pending Acceptance' }).catch(() => ({ success: false })),
          checkoutService.getCheckouts(checkoutParams).catch(() => ({ success: false })),
          governanceService.getDestructionBuckets().catch(() => ({ success: false })),
          retrievalService.getLists().catch(() => ({ success: false })),
          storageService.getRelabelTasks('Pending').catch(() => ({ success: false })),
          documentService.getDocuments({ limit: 100 }).catch(() => ({ success: false })),
          documentService.getDocuments({ physicalStatus: 'Missing', limit: 25 }).catch(() => ({ success: false }))
        ]);

        if (appRes.success) setApprovals(appRes.data || []);
        if (hndRes.success) setHandovers(hndRes.data || []);
        if (chkRes.success) {
          const records = Array.isArray(chkRes.data) ? chkRes.data : (chkRes.data?.records || []);
          setCheckouts(records);
        }
        if (bucketRes.success && bucketRes.data) {
          setRetentionAlerts(bucketRes.data.dueSoon || []);
          setAwaitingVerification(bucketRes.data.awaitingVerification || []);
        }
        if (retRes.success && Array.isArray(retRes.data)) {
          setOpenRetrievals(retRes.data.filter((r) => r.status !== 'Closed'));
        }
        if (relRes.success && Array.isArray(relRes.data)) {
          setRelabelTasks(relRes.data);
        }
        if (docRes.success && Array.isArray(docRes.data)) {
          const now = Date.now();
          setOverdueReviews(
            docRes.data.filter((d) => !d.retentionDestruction?.isDestroyed && d.reviewDate && new Date(d.reviewDate).getTime() < now)
          );
        }
        if (missRes.success && Array.isArray(missRes.data)) {
          setMissingDocs(missRes.data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchTasks();
  }, [user]);

  const totalTasks =
    approvals.length +
    handovers.length +
    checkouts.length +
    retentionAlerts.length +
    awaitingVerification.length +
    openRetrievals.length +
    relabelTasks.length +
    overdueReviews.length +
    missingDocs.length;

  const renderSection = ({ title, count, icon: Icon, iconClass, ctaLabel, ctaPath, items, emptyText, renderItem }) => (
    <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3.5">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Icon className={`w-4 h-4 ${iconClass}`} />
          <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wide">
            {title} ({count})
          </h2>
        </div>
        <button onClick={() => navigate(ctaPath)} className="text-[11px] font-semibold text-orange-600 hover:underline cursor-pointer">
          {ctaLabel}
        </button>
      </div>
      <div className="space-y-2 max-h-60 overflow-y-auto">
        {items.length === 0 ? (
          <div className="text-center py-6 text-xs text-slate-400">{emptyText}</div>
        ) : (
          items.map(renderItem)
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">My Action Tasks (9-Bucket Cockpit)</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Unified GxP queue across approvals, handovers, checkouts, retention alerts, verifications, retrievals, re-labels, reviews, and missing binders.
          </p>
        </div>
        <div className="text-xs font-mono bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 shadow-xs">
          Open Action Items: <strong className="text-orange-700 dark:text-orange-400 font-bold">{loading ? '...' : totalTasks}</strong>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {renderSection({
          title: '1. Approvals Pending',
          count: approvals.length,
          icon: ShieldCheck,
          iconClass: 'text-orange-600',
          ctaLabel: 'All Approvals',
          ctaPath: '/workflow/approvals',
          items: approvals,
          emptyText: 'No pending approvals',
          renderItem: (app) => (
            <div key={app._id} onClick={() => navigate('/workflow/approvals')} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-orange-500 cursor-pointer text-xs space-y-0.5">
              <div className="flex justify-between"><span className="font-semibold">{app.type}</span><span className="font-mono text-[10px] text-orange-700">{app.document?.documentNumber}</span></div>
              <p className="text-slate-500 text-[11px] truncate">{app.comments || 'Awaiting QA e-sign'}</p>
            </div>
          )
        })}

        {renderSection({
          title: '2. Handovers to Accept',
          count: handovers.length,
          icon: ArrowRightLeft,
          iconClass: 'text-purple-600',
          ctaLabel: 'Custody',
          ctaPath: '/physical/custody',
          items: handovers,
          emptyText: 'No pending handovers',
          renderItem: (hnd) => (
            <div key={hnd._id} onClick={() => navigate('/physical/custody')} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-purple-500 cursor-pointer text-xs space-y-0.5">
              <div className="flex justify-between"><span className="font-mono font-bold text-purple-700">{hnd.handoverNumber}</span><span className="text-[10px] text-slate-400">{hnd.handoverType || 'Custody'}</span></div>
              <p className="text-slate-600 dark:text-slate-300 text-[11px] truncate">From: {hnd.previousCustodian?.name}</p>
            </div>
          )
        })}

        {renderSection({
          title: '3. Checked-Out Binders',
          count: checkouts.length,
          icon: ClipboardList,
          iconClass: 'text-amber-600',
          ctaLabel: 'Registry',
          ctaPath: '/physical/checkout',
          items: checkouts,
          emptyText: 'No checked-out binders',
          renderItem: (chk) => (
            <div key={chk._id} onClick={() => navigate('/physical/checkout')} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-amber-500 cursor-pointer text-xs space-y-0.5">
              <div className="flex justify-between"><span className="font-mono font-bold">{chk.document?.documentNumber}</span><span className={`font-mono text-[10px] ${chk.isOverdue ? 'text-rose-600 font-bold' : 'text-amber-700'}`}>{chk.badge?.label || 'Active'}</span></div>
              <p className="text-slate-500 text-[11px] truncate">{chk.document?.title}</p>
            </div>
          )
        })}

        {renderSection({
          title: '4. Retention Alerts',
          count: retentionAlerts.length,
          icon: Clock,
          iconClass: 'text-amber-600',
          ctaLabel: 'Retention',
          ctaPath: '/workflow/review-retention',
          items: retentionAlerts,
          emptyText: 'No retention alerts due soon',
          renderItem: ({ doc }) => (
            <div key={doc._id} onClick={() => navigate('/workflow/review-retention')} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-amber-500 cursor-pointer text-xs space-y-0.5">
              <div className="flex justify-between"><span className="font-mono font-bold text-amber-700">{doc.documentNumber}</span><span className="text-[10px] text-slate-400">{doc.batchCategory || 'Commercial'}</span></div>
              <p className="text-slate-500 text-[11px] truncate">{doc.title}</p>
            </div>
          )
        })}

        {renderSection({
          title: '5. Verifications Pending',
          count: awaitingVerification.length,
          icon: CheckSquare,
          iconClass: 'text-emerald-600',
          ctaLabel: 'Verify',
          ctaPath: '/workflow/review-retention',
          items: awaitingVerification,
          emptyText: 'No destructions awaiting verifier',
          renderItem: ({ doc, request }) => (
            <div key={doc._id} onClick={() => navigate('/workflow/review-retention')} className="p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900 hover:border-emerald-500 cursor-pointer text-xs space-y-0.5">
              <div className="flex justify-between"><span className="font-mono font-bold text-emerald-700">{doc.documentNumber}</span><span className="text-[10px] font-mono">{request?.destructionNumber}</span></div>
              <p className="text-slate-500 text-[11px] truncate">Doer finished — needs 2nd-person verify</p>
            </div>
          )
        })}

        {renderSection({
          title: '6. Open Pick Lists',
          count: openRetrievals.length,
          icon: ClipboardList,
          iconClass: 'text-indigo-600',
          ctaLabel: 'Retrievals',
          ctaPath: '/physical/retrieval-lists',
          items: openRetrievals,
          emptyText: 'No open inspection pick lists',
          renderItem: (ret) => (
            <div key={ret._id} onClick={() => navigate('/physical/retrieval-lists')} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-500 cursor-pointer text-xs space-y-0.5">
              <div className="flex justify-between"><span className="font-mono font-bold text-indigo-700">{ret.listNumber}</span><span className="text-[10px]">{ret.status}</span></div>
              <p className="text-slate-500 text-[11px] truncate">{ret.title} ({ret.auditorName})</p>
            </div>
          )
        })}

        {renderSection({
          title: '7. Re-label Tasks',
          count: relabelTasks.length,
          icon: Tag,
          iconClass: 'text-sky-600',
          ctaLabel: 'Re-label',
          ctaPath: '/physical/relabel-tasks',
          items: relabelTasks,
          emptyText: 'No spine labels need reprinting',
          renderItem: (task) => (
            <div key={task._id} onClick={() => navigate('/physical/relabel-tasks')} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-sky-500 cursor-pointer text-xs space-y-0.5">
              <div className="flex justify-between"><span className="font-mono font-bold text-sky-700">{task.taskNumber}</span><span className="text-[10px] font-mono">{task.setCode}</span></div>
              <p className="text-slate-500 text-[11px] truncate">{task.triggerReason}</p>
            </div>
          )
        })}

        {renderSection({
          title: '8. Overdue Reviews',
          count: overdueReviews.length,
          icon: CalendarClock,
          iconClass: 'text-rose-600',
          ctaLabel: 'Review',
          ctaPath: '/workflow/review-retention',
          items: overdueReviews,
          emptyText: 'No overdue periodic reviews',
          renderItem: (doc) => (
            <div key={doc._id} onClick={() => navigate(`/documents/${doc._id}`)} className="p-2.5 rounded-xl border border-rose-200 dark:border-rose-900 hover:border-rose-500 cursor-pointer text-xs space-y-0.5">
              <div className="flex justify-between"><span className="font-mono font-bold text-rose-700">{doc.documentNumber}</span><span className="text-[10px] font-mono text-rose-600">Overdue</span></div>
              <p className="text-slate-500 text-[11px] truncate">{doc.title}</p>
            </div>
          )
        })}

        {renderSection({
          title: '9. Missing Binders',
          count: missingDocs.length,
          icon: FileWarning,
          iconClass: 'text-rose-600',
          ctaLabel: 'Audit Map',
          ctaPath: '/physical/audit',
          items: missingDocs,
          emptyText: 'No missing physical binders',
          renderItem: (doc) => (
            <div key={doc._id} onClick={() => navigate(`/documents/${doc._id}`)} className="p-2.5 rounded-xl border border-rose-300 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20 cursor-pointer text-xs space-y-0.5">
              <div className="flex justify-between"><span className="font-mono font-bold text-rose-700">{doc.documentNumber}</span><span className="text-[10px] font-bold text-rose-600">MISSING</span></div>
              <p className="text-slate-500 text-[11px] truncate">{doc.title}</p>
            </div>
          )
        })}
      </div>
    </div>
  );
};
