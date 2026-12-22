import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useNavigate } from 'react-router-dom';
import {
  FileText,
  MapPin,
  QrCode,
  Printer,
  Download,
  Edit3,
  History,
  GitBranch,
  Layers,
  ShieldCheck,
  Building,
  Box,
  UserCheck,
  CheckCircle,
  AlertCircle,
  Clock,
  Send,
  MessageSquare,
  ChevronLeft,
  X,
  FileCheck2,
  Lock,
  PlusCircle,
  ShieldAlert,
  RefreshCw,
  Search
} from 'lucide-react';
import { documentService, requestService, governanceService, retrievalService } from '../../services';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../context/ToastContext';
import { AiDocumentAssistant } from '../../components/documents/AiDocumentAssistant';

export const DocumentDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, hasRole } = useAuth();

  const [docData, setDocData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('viewer');
  const [error, setError] = useState('');

  // Role-based request types definition
  const roleRequestTypes = useMemo(() => {
    const role = user?.role || 'User';

    // Admin, QA Manager, QA, Document Controller: Full Access
    if (['Admin', 'QA Manager', 'QA', 'Document Controller'].includes(role)) {
      return [
        { value: 'Print', label: 'Controlled Print Copy' },
        { value: 'Download', label: 'Controlled Electronic Download' },
        { value: 'Checkout', label: 'Physical Binder Checkout' },
        { value: 'Controlled-Copy', label: 'Controlled Official Issuance' },
        { value: 'Custody Change', label: 'Custody Transfer' },
        { value: 'Document Change', label: 'Document Revision Request' }
      ];
    }

    // Department Head: Operational, Issuance & Revision
    if (role === 'Department Head') {
      return [
        { value: 'Print', label: 'Controlled Print Copy' },
        { value: 'Download', label: 'Controlled Electronic Download' },
        { value: 'Checkout', label: 'Physical Binder Checkout' },
        { value: 'Controlled-Copy', label: 'Controlled Official Issuance' },
        { value: 'Document Change', label: 'Document Revision Request' }
      ];
    }

    // Custodian: Vault Physical Checkout & Custody Transfer
    if (role === 'Custodian') {
      return [
        { value: 'Checkout', label: 'Physical Binder Checkout' },
        { value: 'Custody Change', label: 'Custody Transfer' },
        { value: 'Print', label: 'Controlled Print Copy' }
      ];
    }

    // General User / Operator / Employee: Basic Operational Requests (Print & Physical Checkout)
    return [
      { value: 'Print', label: 'Controlled Print Copy' },
      { value: 'Checkout', label: 'Physical Binder Checkout' }
    ];
  }, [user?.role]);

  // Modals
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [requestType, setRequestType] = useState('Print');
  const [requestReason, setRequestReason] = useState('');
  const [requestUrgency, setRequestUrgency] = useState('Normal');
  const [requestSuccess, setRequestSuccess] = useState('');

  useEffect(() => {
    if (roleRequestTypes.length > 0 && !roleRequestTypes.some(t => t.value === requestType)) {
      setRequestType(roleRequestTypes[0].value);
    }
  }, [roleRequestTypes]);

  const [showWhereIsItModal, setShowWhereIsItModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [viewerPage, setViewerPage] = useState(1);
  const [controlledCopies, setControlledCopies] = useState([]);
  const [diffData, setDiffData] = useState(null);
  const [fromVer, setFromVer] = useState('');
  const [toVer, setToVer] = useState('');
  const [showQuickRetrieval, setShowQuickRetrieval] = useState(false);
  const [quickRetTitle, setQuickRetTitle] = useState('');
  const [quickRetAuditor, setQuickRetAuditor] = useState('');
  const [issuingCopy, setIssuingCopy] = useState(false);

  // Dedicated Document Audit Trail State
  const [docAuditLogs, setDocAuditLogs] = useState([]);
  const [auditSummary, setAuditSummary] = useState({ totalEvents: 0, verifiedHashes: 0, actionBreakdown: {} });
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState('');

  // AI Assistant Chat State
  const [chatMessages, setChatMessages] = useState([
    {
      sender: 'assistant',
      text: 'Hello! I am your GxP Document Assistant. Ask me to summarize this procedure, highlight critical control points, or generate a compliance quiz.'
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const fetchDocument = async () => {
    try {
      setLoading(true);
      const res = await documentService.getDocumentById(id);
      if (res.success && res.data) {
        setDocData(res.data);
        if (!auditSearch && !auditActionFilter && Array.isArray(res.data.auditLogs)) {
          setDocAuditLogs(res.data.auditLogs);
        }
      } else {
        setError('Document not found');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load document');
    } finally {
      setLoading(false);
    }
  };

  const fetchGovernanceExtras = async (fv = '', tv = '') => {
    try {
      const [ccRes, diffRes] = await Promise.all([
        governanceService.getControlledCopies({ documentId: id }).catch(() => ({ success: true, data: [] })),
        governanceService.getRelatedAndDiff(id, { fromVersion: fv, toVersion: tv }).catch(() => ({ success: false }))
      ]);
      if (ccRes.success) setControlledCopies(ccRes.data || []);
      if (diffRes.success) setDiffData(diffRes.data || null);
    } catch (e) {
      // ignore
    }
  };

  const formatISTDateTime = (dt) => {
    if (!dt) return '—';
    try {
      return `${new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      }).format(new Date(dt))} IST`;
    } catch {
      return new Date(dt).toLocaleString();
    }
  };

  const getAuditActionStyle = (act = '') => {
    const u = String(act).toUpperCase();
    if (u.includes('APPROVE')) return { dot: 'bg-emerald-500 text-white border-emerald-200', badge: 'bg-emerald-50 text-emerald-800 border-emerald-300', icon: CheckCircle };
    if (u.includes('REJECT') || u.includes('DESTROY') || u.includes('MISSING')) return { dot: 'bg-rose-500 text-white border-rose-200', badge: 'bg-rose-50 text-rose-800 border-rose-300', icon: ShieldAlert };
    if (u.includes('CHECKOUT') || u.includes('RETURN') || u.includes('HANDOVER')) return { dot: 'bg-sky-600 text-white border-sky-200', badge: 'bg-sky-50 text-sky-800 border-sky-300', icon: Box };
    if (u.includes('PRINT') || u.includes('DOWNLOAD')) return { dot: 'bg-amber-500 text-white border-amber-200', badge: 'bg-amber-50 text-amber-800 border-amber-300', icon: Printer };
    if (u.includes('EDIT') || u.includes('REVIEW') || u.includes('VERSION')) return { dot: 'bg-indigo-600 text-white border-indigo-200', badge: 'bg-indigo-50 text-indigo-800 border-indigo-300', icon: Edit3 };
    return { dot: 'bg-orange-600 text-white border-orange-200', badge: 'bg-orange-50 text-orange-900 border-orange-300', icon: History };
  };

  const fetchDocumentAuditTrail = async (searchVal = auditSearch, actionVal = auditActionFilter) => {
    if (!id) return;
    try {
      setAuditLoading(true);
      const res = await documentService.getDocumentAuditTrail(id, {
        ...(searchVal?.trim() ? { search: searchVal.trim() } : {}),
        ...(actionVal ? { action: actionVal } : {}),
        limit: 100
      });
      if (res.success && res.data) {
        setDocAuditLogs(res.data.logs || []);
        setAuditSummary(res.data.summary || { totalEvents: (res.data.logs || []).length, verifiedHashes: 0, actionBreakdown: {} });
      }
    } catch (err) {
      console.error('Failed to load document audit trail', err);
    } finally {
      setAuditLoading(false);
    }
  };

  useEffect(() => {
    fetchDocument();
    fetchGovernanceExtras();
    fetchDocumentAuditTrail('', '');
  }, [id]);

  useEffect(() => {
    if (activeTab === 'document_audit') {
      fetchDocumentAuditTrail(auditSearch, auditActionFilter);
    } else if (activeTab === 'requests' || activeTab === 'metadata' || activeTab === 'location' || activeTab === 'related') {
      fetchDocument();
    } else if (activeTab === 'versions') {
      fetchDocument();
      fetchGovernanceExtras(fromVer, toVer);
    }
  }, [activeTab, auditActionFilter]);

  // Handle New Request Submission
  const handleCreateRequest = async (e) => {
    e.preventDefault();
    if (!requestReason.trim()) return;

    try {
      const res = await requestService.createRequest({
        documentId: id,
        requestType,
        reason: requestReason,
        urgency: requestUrgency
      });
      if (res.success) {
        setRequestSuccess(`Request ${res.data.requestNumber} submitted for QA review.`);
        setRequestReason('');
        toast.success(`Request ${res.data.requestNumber} logged in Document Audit Trail.`);
        fetchDocument();
        fetchDocumentAuditTrail(auditSearch, auditActionFilter);
        setTimeout(() => {
          setShowRequestModal(false);
          setRequestSuccess('');
        }, 1200);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to submit request');
    }
  };

  // Handle AI Assistant Prompt
  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || aiLoading) return;

    const userPrompt = chatInput.trim();
    setChatMessages(prev => [...prev, { sender: 'user', text: userPrompt }]);
    setChatInput('');
    setAiLoading(true);

    try {
      const res = await documentService.askAssistant(id, userPrompt);
      if (res.success && res.data) {
        if (!res.data.configured) {
          setChatMessages(prev => [
            ...prev,
            {
              sender: 'assistant',
              text: `ℹ️ ${res.data.message}\n(Document Context Verified: ${res.data.documentContext?.documentNumber} - ${res.data.documentContext?.title})`
            }
          ]);
        } else {
          setChatMessages(prev => [
            ...prev,
            { sender: 'assistant', text: res.data.response }
          ]);
        }
      }
    } catch (err) {
      setChatMessages(prev => [
        ...prev,
        { sender: 'assistant', text: 'Error connecting to Document Assistant engine.' }
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  const currentUserId = String(user?._id || user?.id || '');
  const isRestrictedUser = ['User', 'User / Viewer', 'Viewer', 'Employee'].includes(user?.role);
  const requests = docData?.requests || [];
  const hasApprovedDownload = requests.some(
    (r) =>
      r.requestType === 'Download' &&
      r.status === 'Approved' &&
      String(r.requester?._id || r.requester) === currentUserId
  );
  const canDownloadPdf = !isRestrictedUser || hasApprovedDownload;

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p' && !canDownloadPdf) {
        e.preventDefault();
        toast.error('Print locked: Submit and receive approval for a Controlled Print Request first.');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canDownloadPdf]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-slate-400">
        <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mb-3"></div>
        <p className="text-xs font-medium">Loading GxP Document Dossier...</p>
      </div>
    );
  }

  if (!docData?.document) {
    return (
      <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
        <h2 className="text-base font-bold text-slate-800">Document Not Found</h2>
        <p className="text-xs text-slate-500 mt-1">The requested document could not be located in the repository.</p>
        <button
          onClick={() => navigate('/workspace/repository')}
          className="mt-4 px-4 py-2 bg-slate-800 text-white rounded-lg text-xs"
        >
          Back to Repository
        </button>
      </div>
    );
  }

  const { document: doc, versions = [], auditLogs = [], relatedDocs = [] } = docData;

  const handleIssueControlledCopy = async (copyType = 'Print') => {
    try {
      setIssuingCopy(true);
      const res = await governanceService.issueControlledCopy({
        documentId: id,
        copyType,
        reason: `Controlled ${copyType} issuance from Document Dossier`
      });
      if (res.success && res.data) {
        const cc = res.data;
        toast.success(`Issued ${cc.copyNumber} (Copy ${cc.copyIndex} of ${cc.totalAuthorizedCopies})`);
        fetchGovernanceExtras();
        fetchDocumentAuditTrail(auditSearch, auditActionFilter);
        const win = window.open('', '_blank', 'width=900,height=700');
        if (win) {
          win.document.write(`<html><head><title>${cc.copyNumber}</title></head>
            <body style="font-family:sans-serif;padding:24px;position:relative;">
              <div style="border:2px solid #ea580c;padding:12px;border-radius:10px;background:#fff7ed;color:#9a3412;font-weight:800;font-family:monospace;text-align:center;margin-bottom:16px;">
                ${cc.watermarkText}
              </div>
              <h2 style="margin:0 0 8px 0;">${doc.documentNumber} — ${doc.title}</h2>
              <p style="font-size:12px;color:#475569;">Copy #${cc.copyNumber} (${cc.copyIndex} of ${cc.totalAuthorizedCopies}) • Department: ${doc.department} • Custodian: ${doc.currentCustodian?.name || 'Vault'}</p>
              <div style="margin-top:20px;padding:18px;border:1px dashed #cbd5e1;background:#f8fafc;white-space:pre-wrap;font-size:12px;line-height:1.6;">
                ${(doc.ocrFullText || doc.description || 'Controlled PDF attachment verified on file.').slice(0, 6000)}
              </div>
              <script>window.print();</script>
            </body></html>`);
          win.document.close();
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to issue controlled copy.');
    } finally {
      setIssuingCopy(false);
    }
  };

  const handleAddToRetrieval = async (e) => {
    e.preventDefault();
    try {
      const res = await retrievalService.createList({
        title: quickRetTitle || `Audit Retrieval - ${doc.documentNumber}`,
        auditorName: quickRetAuditor || user?.name || 'Inspector',
        documentIds: [id]
      });
      if (res.success) {
        toast.success(`Added ${doc.documentNumber} to pick list ${res.data.listNumber}`);
        fetchDocumentAuditTrail(auditSearch, auditActionFilter);
        setShowQuickRetrieval(false);
        setQuickRetTitle('');
        setQuickRetAuditor('');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add to retrieval list.');
    }
  };

  const now = new Date();
  const isReviewPast = doc.reviewDate && new Date(doc.reviewDate) < now;
  const isExpiryPast = doc.expiryDate && new Date(doc.expiryDate) < now;
  const isExpired = doc.status === 'Expired' || isReviewPast || isExpiryPast;

  const tabs = [
    { id: 'viewer', label: 'Viewer', icon: FileText },
    { id: 'metadata', label: 'Metadata', icon: FileCheck2 },
    { id: 'location', label: 'Location & Custody', icon: MapPin },
    { id: 'versions', label: `Versions (${versions.length})`, icon: GitBranch },
    { id: 'assistant', label: 'Procedure Q&A', icon: MessageSquare },
    { id: 'requests', label: `Requests (${requests.length})`, icon: Clock },
    { id: 'document_audit', label: `Document Audit Trail `, icon: History },
    { id: 'related', label: `Related (${relatedDocs.length})`, icon: Layers }
  ];

  return (
    <div className="space-y-5">
      {/* Back button */}
      <div>
        <button
          onClick={() => navigate('/workspace/repository')}
          className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium transition"
        >
          <ChevronLeft className="w-4 h-4" /> Back to Document Repository
        </button>
      </div>

      {/* Sticky Header with Document Information & Quick Actions */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border-[1.5px] border-slate-300/95 dark:border-slate-600/80 shadow-[0_6px_22px_-5px_rgba(15,23,42,0.12),0_2px_8px_-2px_rgba(15,23,42,0.06)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="font-mono font-bold text-lg text-orange-950">{doc.documentNumber}</span>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
              Rev {doc.version}
            </span>
            {isExpired ? (
              <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-300 flex items-center gap-1 shadow-2xs">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse"></span>
                Expired
              </span>
            ) : doc.status === 'Effective' ? (
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                Effective
              </span>
            ) : (
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-orange-50 text-orange-800 border border-orange-200">
                {doc.status}
              </span>
            )}
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
              Physical: {doc.physicalStatus}
            </span>
          </div>
          <h1 className="text-base font-bold text-slate-900 mt-1">{doc.title}</h1>
          <div className="flex items-center gap-4 text-xs text-slate-500 mt-1 flex-wrap">
            <span>Dept: <strong className="text-slate-700 font-semibold">{doc.department}</strong></span>
            <span>•</span>
            <span>Custodian: <strong className="text-slate-700 font-semibold">{doc.currentCustodian?.name || 'Unassigned'}</strong></span>
            <span>•</span>
            <span>Vault: <strong className="font-mono text-slate-700">{doc.storageLocation?.code || 'Central'}</strong></span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            onClick={() => setShowWhereIsItModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-50 hover:bg-orange-100 text-orange-700 text-xs font-semibold rounded-lg border border-orange-200 shadow-2xs transition cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-orange-600" />
            Where is it?
          </button>
          <button
            onClick={() => setShowQrModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0b192c] hover:bg-[#1a2d47] text-white text-xs font-semibold rounded-lg shadow-xs transition cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5 text-orange-400" />
            Label
          </button>
          <button
            type="button"
            onClick={() => {
              setQuickRetTitle(`Audit Retrieval - ${doc.documentNumber}`);
              setShowQuickRetrieval(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg border border-slate-300 transition cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5 text-orange-600" />
            Add to Retrieval
          </button>
          {canDownloadPdf && !doc.retentionDestruction?.isDestroyed && (
            <button
              type="button"
              disabled={issuingCopy}
              onClick={() => handleIssueControlledCopy('Print')}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-orange-400" />
              Issue Watermarked Copy
            </button>
          )}
          <button
            onClick={() => setShowRequestModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-lg shadow-sm transition"
          >
            <Printer className="w-3.5 h-3.5" />
            Request Print / Download
          </button>
        </div>
      </div>

      {/* Permanent DESTROYED Banner */}
      {(doc.retentionDestruction?.isDestroyed || doc.physicalStatus === 'Destroyed') && (
        <div className="bg-rose-600 text-white rounded-2xl p-4 flex items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-6 h-6 shrink-0" />
            <div>
              <div className="text-sm font-extrabold tracking-wide uppercase">
                DESTROYED — PERMANENTLY DECOMMISSIONED RECORD
              </div>
              <div className="text-xs text-rose-100">
                Certificate #: <strong className="font-mono">{doc.retentionDestruction?.certificateNumber || 'Certified'}</strong> • Method: {doc.retentionDestruction?.destructionMethod || 'Certified Shredding'} • Controlled copies recalled.
              </div>
            </div>
          </div>
          <span className="px-3 py-1 rounded-lg bg-rose-800 font-mono text-xs font-bold shrink-0">
            NO PHYSICAL BINDER
          </span>
        </div>
      )}

      {/* GxP Compliance Warning Alert for Expired / Overdue Document */}
      {isExpired && (
        <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 flex items-start gap-3.5 text-rose-900 shadow-xs">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-rose-800">
                GxP Compliance Alert: Controlled Document Expired / Periodic Review Lapsed
              </span>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-rose-200/80 text-rose-900 uppercase">
                Invalid for Operational Use
              </span>
            </div>
            <p className="text-xs text-rose-700 leading-relaxed">
              This controlled document has passed its designated <strong>Next Review Date ({doc.reviewDate ? new Date(doc.reviewDate).toLocaleDateString() : 'Lapsed'})</strong>{doc.expiryDate ? ` / Expiry Date (${new Date(doc.expiryDate).toLocaleDateString()})` : ''}. Under 21 CFR Part 11 and Good Documentation Practices (GDP), this procedure is legally invalid for active batch manufacturing, QC testing, or product release until formally re-assessed, revised, and re-approved by QA.
            </p>
          </div>
        </div>
      )}

      {/* Tabs Navigation */}
      <div className="flex border-[1.5px] border-slate-300/95 dark:border-slate-600/80 space-x-1 overflow-x-auto bg-white dark:bg-slate-900 px-4 rounded-xl shadow-[0_4px_14px_-4px_rgba(15,23,42,0.10)]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 py-3 px-3.5 text-xs font-semibold border-b-2 transition whitespace-nowrap cursor-pointer ${activeTab === tab.id
                ? 'border-orange-600 text-orange-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
                } ${tab.isAi ? 'text-indigo-600' : ''}`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: PDF VIEWER + AI DOCUMENT ASSISTANT */}
      {activeTab === 'viewer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 p-6 rounded-2xl border-[1.5px] border-slate-300/95 dark:border-slate-600/80 shadow-[0_6px_22px_-5px_rgba(15,23,42,0.12),0_2px_8px_-2px_rgba(15,23,42,0.06)] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 text-xs">
              <span className="font-semibold text-slate-700">Official Controlled Document Preview</span>
              <div className="flex items-center gap-2">
                {canDownloadPdf ? (
                  <a
                    href={doc.fileUrl}
                    download={doc.fileName}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => {
                      documentService.logDocumentAccess(id, 'Download')
                        .then(() => fetchDocumentAuditTrail(auditSearch, auditActionFilter))
                        .catch(() => { });
                    }}
                    className="flex items-center gap-1.5 px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-medium border border-slate-300"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Authorized PDF
                  </a>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setRequestType('Download');
                        setShowRequestModal(true);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1 bg-orange-50 hover:bg-orange-100 text-orange-700 rounded text-xs font-semibold border border-orange-200 transition"
                    >
                      <Download className="w-3.5 h-3.5" /> Request Download
                    </button>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-600 rounded text-xs font-medium border border-slate-200">
                      <Lock className="w-3 h-3" /> View only
                    </span>
                  </>
                )}
              </div>
            </div>
            <div
              onContextMenu={(e) => {
                if (!canDownloadPdf) e.preventDefault();
              }}
              className="w-full h-[650px] bg-slate-100 rounded-xl overflow-hidden border border-slate-200"
            >
              <iframe
                key={`${doc.fileUrl}-${viewerPage}`}
                src={
                  canDownloadPdf
                    ? `${doc.fileUrl}#page=${viewerPage}`
                    : `${doc.fileUrl}#page=${viewerPage}&toolbar=0&navpanes=0`
                }
                title="Document PDF"
                className="w-full h-full border-0"
              />
            </div>
          </div>

          <div className="lg:col-span-4">
            <AiDocumentAssistant documentId={id} doc={doc} onJumpToPage={(pn) => setViewerPage(pn)} />
          </div>
        </div>
      )}

      {/* TAB 2: METADATA */}
      {activeTab === 'metadata' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border-[1.5px] border-slate-300/95 dark:border-slate-600/80 shadow-[0_6px_22px_-5px_rgba(15,23,42,0.12),0_2px_8px_-2px_rgba(15,23,42,0.06)] space-y-6 animate-fade-in">
          <h2 className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider pb-2 border-b border-slate-200 dark:border-slate-700">
            GxP Document Metadata
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-5 text-xs">
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Document No.</span>
              <span className="font-mono font-bold text-orange-700 text-sm">{doc.documentNumber}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Title</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{doc.title}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Version</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">{doc.version || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Department</span>
              <span className="font-medium text-slate-800 dark:text-slate-200">{doc.department || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Product</span>
              <span className="text-slate-700 dark:text-slate-300">{doc.product || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Batch No. (BMR/BPR)</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">{doc.batchNumber || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Effective / Mfg. Date</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {(doc.effectiveDate || doc.manufacturingDate) ? new Date(doc.effectiveDate || doc.manufacturingDate).toLocaleDateString('en-IN') : '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Review / Expiry Date</span>
              <span className={`font-mono flex items-center gap-1.5 ${(isReviewPast || isExpiryPast) ? 'text-rose-600 font-bold' : 'text-slate-700 dark:text-slate-300'}`}>
                {(doc.reviewDate || doc.expiryDate) ? new Date(doc.reviewDate || doc.expiryDate).toLocaleDateString('en-IN') : '—'}
                {(isReviewPast || isExpiryPast) && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 uppercase">
                    {isExpiryPast ? 'Expired' : 'Overdue'}
                  </span>
                )}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Prepared by</span>
              <span className="text-slate-700 dark:text-slate-300">{doc.preparedBy || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Reviewed by</span>
              <span className="text-slate-700 dark:text-slate-300">{doc.reviewedBy || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Approved by</span>
              <span className="text-slate-700 dark:text-slate-300">{doc.approvedBy || '—'}</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LOCATION & CUSTODY */}
      {activeTab === 'location' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border-[1.5px] border-slate-300/95 dark:border-slate-600/80 shadow-[0_6px_22px_-5px_rgba(15,23,42,0.12),0_2px_8px_-2px_rgba(15,23,42,0.06)] space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <Building className="w-4 h-4 text-orange-600" />
              <h2 className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                Physical Archival Hierarchy
              </h2>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between border-b pb-2 border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Building:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{doc.storageLocation?.building || '—'}</span>
              </div>
              <div className="flex justify-between border-b pb-2 border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Area:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{doc.storageLocation?.area || '—'}</span>
              </div>
              <div className="flex justify-between border-b pb-2 border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Room:</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">{doc.storageLocation?.room || '—'}</span>
              </div>
              <div className="flex justify-between border-b pb-2 border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Rack / Shelf / Bin:</span>
                <span className="font-mono font-bold text-orange-700">{doc.storageLocation?.code || '—'}</span>
              </div>
              <div className="flex justify-between border-b pb-2 border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Box Identifier:</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">{doc.boxNumber || '—'}</span>
              </div>
              <div className="flex justify-between border-b pb-2 border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Physical File #:</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">{doc.fileNumber || `${doc.documentNumber}-F1`}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">7-Level Position Code:</span>
                <span className="font-mono font-bold text-orange-700">{doc.positionCode || doc.storageLocation?.code || '—'}</span>
              </div>
            </div>
            {doc.locationHistory && doc.locationHistory.length > 0 && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="text-[11px] font-bold uppercase text-slate-500">Location Move History</div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {doc.locationHistory.map((h, idx) => (
                    <div key={idx} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]">
                      <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {h.oldCode || h.fromLocationCode || 'Assigned'} → {h.newCode || h.toLocationCode || 'Updated'}
                      </div>
                      <div className="text-slate-500">{h.reason} • {h.changedAt ? formatISTDateTime(h.changedAt) : ''}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border-[1.5px] border-slate-300/95 dark:border-slate-600/80 shadow-[0_6px_22px_-5px_rgba(15,23,42,0.12),0_2px_8px_-2px_rgba(15,23,42,0.06)] space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <UserCheck className="w-4 h-4 text-orange-600" />
              <h2 className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                Accountable Custodian
              </h2>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between border-b pb-2 border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Custodian Name:</span>
                <span className="font-bold text-slate-900 dark:text-slate-100">{doc.currentCustodian?.name || '—'}</span>
              </div>
              <div className="flex justify-between border-b pb-2 border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Email:</span>
                <span className="text-slate-700 dark:text-slate-300">{doc.currentCustodian?.email || '—'}</span>
              </div>
              <div className="flex justify-between border-b pb-2 border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Department:</span>
                <span className="text-slate-700 dark:text-slate-300">{doc.currentCustodian?.department || '—'}</span>
              </div>
              <div className="flex justify-between border-b pb-2 border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Employee ID:</span>
                <span className="font-mono text-slate-700 dark:text-slate-300">{doc.currentCustodian?.employeeId || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Physical Copies in Circulation:</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{doc.physicalCopiesCount || 1}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: REVISION HISTORY & DIFF */}
      {activeTab === 'versions' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border-[1.5px] border-slate-300/95 dark:border-slate-600/80 shadow-[0_6px_22px_-5px_rgba(15,23,42,0.12),0_2px_8px_-2px_rgba(15,23,42,0.06)] space-y-5 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Revision History & Version Comparison</h2>
            {versions.length >= 2 && (
              <div className="flex items-center gap-2 text-xs">
                <select
                  value={fromVer}
                  onChange={(e) => {
                    setFromVer(e.target.value);
                    fetchGovernanceExtras(e.target.value, toVer);
                  }}
                  className="px-2 py-1 border border-slate-300 rounded-lg font-mono"
                >
                  <option value="">Previous Version</option>
                  {versions.map((v) => <option key={v._id} value={v.version}>v{v.version}</option>)}
                </select>
                <span className="text-slate-400">vs</span>
                <select
                  value={toVer}
                  onChange={(e) => {
                    setToVer(e.target.value);
                    fetchGovernanceExtras(fromVer, e.target.value);
                  }}
                  className="px-2 py-1 border border-slate-300 rounded-lg font-mono"
                >
                  <option value="">Latest Version</option>
                  {versions.map((v) => <option key={v._id} value={v.version}>v{v.version}</option>)}
                </select>
              </div>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 uppercase text-[11px]">
                  <th className="pb-2">Version</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2">Changelog</th>
                  <th className="pb-2">Uploaded By</th>
                  <th className="pb-2">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {versions.map((ver) => (
                  <tr key={ver._id}>
                    <td className="py-2.5 font-mono font-bold text-orange-700">{ver.version}</td>
                    <td className="py-2.5">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-orange-50 text-orange-800 border border-orange-200">
                        {ver.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-slate-700">{ver.changesDescription}</td>
                    <td className="py-2.5 text-slate-600">{ver.uploadedBy?.name || 'Quality System'}</td>
                    <td className="py-2.5 font-mono text-slate-500">{new Date(ver.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {diffData?.diffLines && diffData.diffLines.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <div className="text-[11px] font-bold uppercase text-slate-600">
                Text Diff: v{diffData.fromVersion} → v{diffData.toVersion}
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] space-y-1 max-h-64 overflow-y-auto">
                {diffData.diffLines.map((line, i) => (
                  <div
                    key={i}
                    className={`px-2 py-0.5 rounded ${line.type === 'added'
                      ? 'bg-emerald-100 text-emerald-900'
                      : line.type === 'removed'
                        ? 'bg-rose-100 text-rose-900 line-through'
                        : 'text-slate-600'
                      }`}
                  >
                    {line.type === 'added' ? '+ ' : line.type === 'removed' ? '- ' : '  '}
                    {line.text}
                  </div>
                ))}
              </div>
            </div>
          )}

          {controlledCopies.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <div className="text-[11px] font-bold uppercase text-slate-600">
                Controlled Copy Issuance Register ({controlledCopies.length})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400 text-[10px] uppercase">
                      <th className="py-1.5">Copy #</th>
                      <th className="py-1.5">Index</th>
                      <th className="py-1.5">Type</th>
                      <th className="py-1.5">Issued To</th>
                      <th className="py-1.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {controlledCopies.map((cc) => (
                      <tr key={cc._id}>
                        <td className="py-2 font-mono font-bold text-orange-700">{cc.copyNumber}</td>
                        <td className="py-2 font-mono">{cc.copyIndex} of {cc.totalAuthorizedCopies}</td>
                        <td className="py-2">{cc.copyType}</td>
                        <td className="py-2">{cc.issuedTo?.name || 'User'}</td>
                        <td className="py-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${cc.status === 'Recalled' ? 'bg-rose-100 text-rose-800' : 'bg-emerald-50 text-emerald-700'
                            }`}>{cc.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: DOCUMENT INQUIRIES & COMPLIANCE Q&A */}
      {activeTab === 'assistant' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border-[1.5px] border-slate-300/95 dark:border-slate-600/80 shadow-[0_6px_22px_-5px_rgba(15,23,42,0.12),0_2px_8px_-2px_rgba(15,23,42,0.06)] space-y-4 animate-fade-in">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-orange-600" />
              <div>
                <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                  Procedure & Compliance Inquiries
                </h2>
                <p className="text-[11px] text-slate-500">
                  Contextual procedure reference grounded on document {doc.documentNumber} ({doc.title}).
                </p>
              </div>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-orange-50 text-orange-800 border border-orange-200">
              Regulatory Reference Active
            </span>
          </div>

          {/* Quick Prompts */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <button
              onClick={() => {
                setChatInput('Summarize the critical control points of this document.');
              }}
              className="px-2.5 py-1 rounded-full border border-orange-200 bg-orange-50/60 text-orange-800 hover:bg-orange-100 transition whitespace-nowrap cursor-pointer"
            >
              Summarize critical control points
            </button>
            <button
              onClick={() => {
                setChatInput('Generate a 3-question training quiz based on this procedure.');
              }}
              className="px-2.5 py-1 rounded-full border border-orange-200 bg-orange-50/60 text-orange-800 hover:bg-orange-100 transition whitespace-nowrap cursor-pointer"
            >
              Generate compliance quiz
            </button>
            <button
              onClick={() => {
                setChatInput('What are the key deviation actions mentioned in this SOP?');
              }}
              className="px-2.5 py-1 rounded-full border border-orange-200 bg-orange-50/60 text-orange-800 hover:bg-orange-100 transition whitespace-nowrap cursor-pointer"
            >
              Key deviation actions
            </button>
          </div>

          {/* Chat Messages Log */}
          <div className="h-80 overflow-y-auto space-y-3 p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs">
            {chatMessages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] p-3 rounded-xl whitespace-pre-wrap ${msg.sender === 'user'
                    ? 'bg-orange-600 text-white rounded-br-none'
                    : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none shadow-xs'
                    }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
            {aiLoading && (
              <div className="text-slate-400 text-xs italic flex items-center gap-2">
                <div className="w-3 h-3 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                Analyzing document text...
              </div>
            )}
          </div>

          {/* Chat Input */}
          <form onSubmit={handleSendChat} className="flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask anything about this document..."
              className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
            />
            <button
              type="submit"
              disabled={aiLoading || !chatInput.trim()}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" /> Ask
            </button>
          </form>
        </div>
      )}

      {/* TAB 6: REQUESTS */}
      {activeTab === 'requests' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border-[1.5px] border-slate-300/95 dark:border-slate-600/80 shadow-[0_6px_22px_-5px_rgba(15,23,42,0.12),0_2px_8px_-2px_rgba(15,23,42,0.06)] space-y-4 animate-fade-in">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
              Document Requests &amp; Checkouts
            </h2>
            <button
              onClick={() => setShowRequestModal(true)}
              className="text-xs font-semibold text-orange-600 hover:underline cursor-pointer"
            >
              + Submit New Request
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-500 uppercase text-[11px]">
                  <th className="py-2.5 px-3">Req #</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Requester</th>
                  <th className="py-2.5 px-3">Reason</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Date &amp; Time (IST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {requests.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-6 text-center text-slate-400">No requests submitted for this document</td>
                  </tr>
                ) : (
                  requests.map((r) => (
                    <tr key={r._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-mono font-bold text-orange-800">{r.requestNumber}</td>
                      <td className="py-2.5 px-3 font-medium">{r.requestType}</td>
                      <td className="py-2.5 px-3">{r.requester?.name || 'User'}</td>
                      <td className="py-2.5 px-3 text-slate-600 truncate max-w-xs">{r.reason}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${r.status === 'Approved' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : r.status === 'Pending' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-500 whitespace-nowrap">{formatISTDateTime(r.createdAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 7: 21 CFR PART 11 DOCUMENT AUDIT TRAIL (CLEAN DYNAMIC TABLE) */}
      {activeTab === 'document_audit' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border-[1.5px] border-slate-300/95 dark:border-slate-600/80 shadow-[0_6px_22px_-5px_rgba(15,23,42,0.12),0_2px_8px_-2px_rgba(15,23,42,0.06)] space-y-4 animate-fade-in">
          {/* Header Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-orange-100 dark:bg-orange-950/60 text-orange-600 flex items-center justify-center">
                  <History className="w-4 h-4" />
                </span>
                Document Audit Trail
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                All live activities for <span className="font-mono font-bold text-orange-700">{doc.documentNumber}</span> in <strong className="text-slate-700 dark:text-slate-300">IST (Asia/Kolkata)</strong>
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => fetchDocumentAuditTrail(auditSearch, auditActionFilter)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shadow-sm hover:shadow transition cursor-pointer"
                title="Refresh Audit Trail"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${auditLoading ? 'animate-spin text-orange-600' : ''}`} />
                Refresh
              </button>
              {docAuditLogs.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const headers = ['S.NO', 'Date & Time (IST)', 'User', 'Role', 'Activity', 'Details & Reason'];
                    const rows = [...docAuditLogs].reverse().map((l, i) => [
                      docAuditLogs.length - i,
                      `"${l.timestampIST || formatISTDateTime(l.timestamp)}"`,
                      `"${(l.user?.name || l.userName || '').replace(/"/g, '""')}"`,
                      `"${(l.user?.role || l.userRole || '').replace(/"/g, '""')}"`,
                      `"${(l.action || '').replace(/"/g, '""')}"`,
                      `"${[l.details, l.reason ? `Reason: ${l.reason}` : ''].filter(Boolean).join(' | ').replace(/"/g, '""')}"`
                    ]);
                    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
                    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${doc.documentNumber || 'document'}-audit-trail-IST.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                    toast.success('Document audit trail exported with IST timestamps.');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm hover:shadow-md transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              )}
            </div>
          </div>

          {/* Search & Action Filter Controls */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchDocumentAuditTrail(auditSearch, auditActionFilter);
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Search user, approval decision, request, checkout, handover..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800"
              />
            </div>
            <select
              value={auditActionFilter}
              onChange={(e) => setAuditActionFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 cursor-pointer"
            >
              <option value="">All Activities ({auditSummary.totalEvents || 0})</option>
              {Object.entries(auditSummary.actionBreakdown || {}).map(([act, cnt]) => (
                <option key={act} value={act}>{act} ({cnt})</option>
              ))}
            </select>
            <button
              type="submit"
              className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl cursor-pointer transition shadow-sm"
            >
              Search
            </button>
            {(auditSearch || auditActionFilter) && (
              <button
                type="button"
                onClick={() => {
                  setAuditSearch('');
                  setAuditActionFilter('');
                  fetchDocumentAuditTrail('', '');
                }}
                className="px-3 py-1.5 border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold rounded-xl cursor-pointer transition"
              >
                Reset
              </button>
            )}
          </form>

          {/* Clean Dynamic Audit Table */}
          {auditLoading ? (
            <div className="space-y-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 rounded-xl border border-slate-200 skeleton-shimmer" />
              ))}
            </div>
          ) : (docAuditLogs.length > 0 ? docAuditLogs : (auditSearch || auditActionFilter ? [] : auditLogs)).length === 0 ? (
            <div className="text-center py-10 text-slate-400 text-xs border border-dashed border-slate-300 rounded-xl">
              No audit activities recorded matching the selected filter.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border-[1.5px] border-slate-300/90 dark:border-slate-600 shadow-sm">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100/80 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                    <th className="py-3 px-3 w-10">S.NO</th>
                    <th className="py-3 px-4 whitespace-nowrap">Date &amp; Time (IST)</th>
                    <th className="py-3 px-4">User / Actor</th>
                    <th className="py-3 px-4">Activity</th>
                    <th className="py-3 px-4">Details &amp; Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700/80 bg-white dark:bg-slate-900">
                  {[...(docAuditLogs.length > 0 ? docAuditLogs : auditLogs)]
                    .sort((a, b) => {
                      const diff = new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime();
                      if (diff !== 0) return diff;
                      return (b.sequenceNumber || 0) - (a.sequenceNumber || 0);
                    })
                    .map((log, idx) => {
                      const style = getAuditActionStyle(log.action);
                      const istDisplay = log.timestampIST || formatISTDateTime(log.timestamp);
                      const actorName = log.user?.name || log.userName || 'System';
                      const actorRole = log.user?.role || log.userRole || '';

                      return (
                        <tr
                          key={log._id || idx}
                          className="hover:bg-orange-50/40 dark:hover:bg-slate-800/60 transition-colors"
                        >
                          <td className="py-3 px-3 font-mono text-slate-400 font-semibold align-top">
                            {docAuditLogs.length - idx}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap align-top">
                            {istDisplay}
                          </td>
                          <td className="py-3 px-4 align-top whitespace-nowrap">
                            <div className="font-semibold text-slate-900 dark:text-white">{actorName}</div>
                            {actorRole && (
                              <div className="text-[10px] text-slate-500">{actorRole}</div>
                            )}
                          </td>
                          <td className="py-3 px-4 align-top whitespace-nowrap">
                            <span className={`inline-block font-mono text-[10px] font-bold px-2 py-0.5 rounded-md border uppercase ${style.badge}`}>
                              {log.action}
                            </span>
                          </td>
                          <td className="py-3 px-4 align-top text-slate-700 dark:text-slate-200">
                            <div>{log.details}</div>
                            {log.reason && (
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                <strong className="text-slate-700 dark:text-slate-300">Reason:</strong> {log.reason}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 8: RELATED DOCUMENTS */}
      {activeTab === 'related' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border-[1.5px] border-slate-300/95 dark:border-slate-600/80 shadow-[0_6px_22px_-5px_rgba(15,23,42,0.12),0_2px_8px_-2px_rgba(15,23,42,0.06)] space-y-4 animate-fade-in">
          <h2 className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
            Related Documents
          </h2>
          {relatedDocs.length === 0 ? (
            <div className="text-center py-6 text-xs text-slate-400 border border-dashed border-slate-300 rounded-xl">
              No related documents found.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {relatedDocs.map((rel) => (
                <div
                  key={rel._id}
                  onClick={() => navigate(`/documents/${rel._id}`)}
                  className="p-3.5 rounded-xl border-[1.5px] border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800/80 shadow-sm hover:shadow-md hover:border-orange-400 hover:bg-orange-50/20 cursor-pointer transition-all duration-200 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-mono font-bold text-orange-800">{rel.documentNumber}</div>
                    <div className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-xs">{rel.title}</div>
                    <div className="text-[10px] text-slate-400">v{rel.version} • {rel.department}</div>
                  </div>
                  <ChevronLeft className="w-4 h-4 rotate-180 text-slate-400" />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: Request Print / Checkout */}
      {showQuickRetrieval && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleAddToRetrieval}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-5 space-y-4 shadow-2xl my-auto text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Add {doc.documentNumber} to Auditor Retrieval List</h3>
              <button type="button" onClick={() => setShowQuickRetrieval(false)} className="text-slate-400 cursor-pointer">✕</button>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Retrieval Pick List Title *</label>
              <input
                type="text"
                required
                value={quickRetTitle}
                onChange={(e) => setQuickRetTitle(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Auditor / Inspector Name *</label>
              <input
                type="text"
                required
                value={quickRetAuditor}
                onChange={(e) => setQuickRetAuditor(e.target.value)}
                placeholder="e.g. FDA Auditor"
                className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowQuickRetrieval(false)} className="px-3 py-1.5 border border-slate-300 rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 bg-orange-600 text-white rounded-lg font-semibold">Add to Pick List</button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {showRequestModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 space-y-4 shadow-2xl my-auto max-h-[calc(100vh-2rem)] overflow-y-auto animate-modal-pop">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-orange-100 dark:bg-orange-950/60 text-orange-600 flex items-center justify-center">
                  <Printer className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Request Document Action</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRequestModal(false)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {requestSuccess ? (
              <div className="p-4 bg-orange-50 dark:bg-orange-950/40 text-orange-800 dark:text-orange-300 border border-orange-200 dark:border-orange-800 rounded-xl text-xs text-center font-medium">
                {requestSuccess}
              </div>
            ) : (
              <form onSubmit={handleCreateRequest} className="space-y-4 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700 dark:text-slate-300">Request Type</label>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800">
                      Role: {user?.role || 'User'}
                    </span>
                  </div>
                  <select
                    value={requestType}
                    onChange={(e) => setRequestType(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                  >
                    {roleRequestTypes.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Regulatory Justification Reason *</label>
                  <textarea
                    rows="3"
                    required
                    value={requestReason}
                    onChange={(e) => setRequestReason(e.target.value)}
                    placeholder="State GxP operational justification (e.g. required for batch testing run)"
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 placeholder:text-slate-400"
                  ></textarea>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Urgency</label>
                  <select
                    value={requestUrgency}
                    onChange={(e) => setRequestUrgency(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Urgent">Urgent (Production Critical)</option>
                    <option value="Low">Low</option>
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowRequestModal(false)}
                    className="px-3.5 py-2 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-xl shadow-xs hover:shadow transition cursor-pointer"
                  >
                    Submit Request
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 2: Where Is It? (3D / Coordinate Locator) */}
      {showWhereIsItModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-6 space-y-4 shadow-2xl my-auto max-h-[calc(100vh-2rem)] overflow-y-auto animate-modal-pop">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-orange-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Physical Coordinate Locator</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowWhereIsItModal(false)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Document Number:</span>
                <span className="font-mono font-bold text-orange-700 dark:text-orange-400">{doc.documentNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Target Facility:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{doc.storageLocation?.building}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Archive Vault / Area:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{doc.storageLocation?.area}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Room:</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">{doc.storageLocation?.room}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Exact Shelf Coordinate:</span>
                <span className="font-mono font-bold text-orange-700 dark:text-orange-400">{doc.storageLocation?.code}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Box & File Tag:</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">{doc.boxNumber} / {doc.fileNumber}</span>
              </div>
            </div>

            {/* Dynamic Vault Slot Visual Locator */}
            <div className="p-4 bg-[#0F172A] rounded-xl text-white text-center space-y-2">
              <span className="text-[11px] font-mono text-orange-400 block uppercase">
                Slot Visual Locator ({doc.storageLocation?.code || 'Central'})
              </span>
              <div className="grid grid-cols-4 gap-1.5 max-w-xs mx-auto py-2">
                {Array.from({ length: Math.max(8, Number(doc.storageLocation?.capacity) || 8) }).slice(0, 8).map((_, i) => {
                  const slotNum = i + 1;
                  const activeSlot = Number(doc.slotPosition) || 1;
                  const isTarget = slotNum === activeSlot;
                  return (
                    <div
                      key={slotNum}
                      className={`h-10 rounded border flex items-center justify-center text-[10px] font-mono ${isTarget ? 'bg-orange-500 border-orange-300 text-slate-900 font-bold shadow-md' : 'bg-slate-800 border-slate-700 text-slate-400'
                        }`}
                    >
                      Slot {slotNum} {isTarget ? '★' : ''}
                    </div>
                  );
                })}
              </div>
              <span className="text-[10px] text-slate-400 block">
                Stored at Slot #{Number(doc.slotPosition) || 1} ({doc.positionCode || doc.storageLocation?.code || 'Vault'}).
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowWhereIsItModal(false)}
              className="w-full py-2 bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-xl text-xs font-semibold transition cursor-pointer"
            >
              Close Locator
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 3: Printable QR Label */}
      {showQrModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-6 text-center space-y-4 shadow-2xl my-auto max-h-[calc(100vh-2rem)] overflow-y-auto animate-modal-pop">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Physical Binder Label</span>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                ✕
              </button>
            </div>
            {doc.qrCodeImage ? (
              <img src={doc.qrCodeImage} alt="QR Code" className="w-44 h-44 mx-auto border border-slate-200 dark:border-slate-700 p-2 rounded-xl bg-white" />
            ) : (
              <div className="w-44 h-44 bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-xs text-slate-400 rounded-xl">QR code unavailable</div>
            )}
            <div className="text-left bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl text-xs space-y-1 border border-slate-200/80 dark:border-slate-700">
              <div><strong className="text-slate-700 dark:text-slate-300">Doc #:</strong> <span className="font-mono text-orange-600 dark:text-orange-400 font-bold">{doc.documentNumber}</span></div>
              <div className="truncate"><strong className="text-slate-700 dark:text-slate-300">Title:</strong> <span className="text-slate-800 dark:text-slate-200">{doc.title}</span></div>
              <div><strong className="text-slate-700 dark:text-slate-300">Location:</strong> <span className="font-mono text-slate-800 dark:text-slate-200">{doc.storageLocation?.code}</span></div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shadow-xs hover:shadow transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print Binder Spine Label
            </button>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

