import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRightLeft,
  UserCheck,
  Plus,
  AlertCircle,
  ShieldCheck,
  XCircle,
  Printer,
  UserMinus,
  QrCode,
  Tag
} from 'lucide-react';
import { handoverService, masterDataService, documentService, storageService } from '../../services';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../context/ToastContext';

const HANDOVER_TYPES = ['Custodian Change', 'Physical', 'Location Transfer', 'Bulk'];

export const CustodyHandovers = () => {
  const { user } = useAuth();
  const isManagerOrAdmin = ['Admin', 'QA', 'QA Manager', 'Document Controller'].includes(user?.role);

  const [handovers, setHandovers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterMy, setFilterMy] = useState(false);

  // New Handover Modal
  const [showModal, setShowModal] = useState(false);
  const [availableDocs, setAvailableDocs] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [locationsList, setLocationsList] = useState([]);
  const [handoverType, setHandoverType] = useState('Custodian Change');
  const [selectedDocIds, setSelectedDocIds] = useState([]);
  const [targetCustodianId, setTargetCustodianId] = useState('');
  const [targetLocationId, setTargetLocationId] = useState('');
  const [reason, setReason] = useState('');
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Employee-Exit Helper Modal (PDF Slide 32)
  const [showExitModal, setShowExitModal] = useState(false);
  const [departingUserId, setDepartingUserId] = useState('');
  const [exitNewCustodianId, setExitNewCustodianId] = useState('');
  const [exitReason, setExitReason] = useState('Employee exit / department transition bulk custody handover');
  const [exitSubmitting, setExitSubmitting] = useState(false);

  // Custody Action Modal (Accept / Reject + Receiver QR Verification)
  const [actionModal, setActionModal] = useState({
    isOpen: false,
    handover: null,
    type: 'accept',
    remarks: '',
    acknowledged: false,
    scannedDocIds: [],
    error: ''
  });
  const [actionSubmitting, setActionSubmitting] = useState(false);

  const fetchHandovers = async () => {
    try {
      setLoading(true);
      const res = await handoverService.getHandovers({ myOnly: filterMy });
      if (res.success && res.data) {
        setHandovers(res.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHandovers();
  }, [filterMy]);

  const loadFormDependencies = async () => {
    const [docsRes, usersRes, locsRes] = await Promise.all([
      documentService.getDocuments({ limit: 80 }),
      masterDataService.getUsers(),
      storageService.getLocations().catch(() => ({ data: [] }))
    ]);
    if (docsRes.success) setAvailableDocs(docsRes.data || []);
    if (usersRes.success) setUsersList(usersRes.data || []);
    if (locsRes.success) setLocationsList(locsRes.data || []);
  };

  const handleOpenCreateModal = async () => {
    try {
      await loadFormDependencies();
      setShowModal(true);
    } catch (e) {
      console.error(e);
    }
  };

  const handleOpenExitModal = async () => {
    try {
      await loadFormDependencies();
      setShowExitModal(true);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (selectedDocIds.length === 0 || !targetCustodianId || !reason) return;

    try {
      setSubmitting(true);
      const res = await handoverService.createHandover({
        handoverType,
        documentIds: selectedDocIds,
        newCustodianId: targetCustodianId,
        targetLocationId: handoverType === 'Location Transfer' ? targetLocationId : null,
        reason,
        remarks
      });
      if (res.success) {
        toast.success(`${handoverType} initiated: ${res.data?.handoverNumber || 'Submitted'}`);
        setShowModal(false);
        setSelectedDocIds([]);
        setTargetCustodianId('');
        setTargetLocationId('');
        setReason('');
        setRemarks('');
        fetchHandovers();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to initiate handover');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmployeeExitSubmit = async (e) => {
    e.preventDefault();
    if (!departingUserId || !exitNewCustodianId) return;
    try {
      setExitSubmitting(true);
      const res = await handoverService.createEmployeeExitHandover({
        departingUserId,
        newCustodianId: exitNewCustodianId,
        reason: exitReason
      });
      if (res.success) {
        toast.success(`Employee-exit bulk transfer created (${res.data?.handoverNumber})`);
        setShowExitModal(false);
        setDepartingUserId('');
        setExitNewCustodianId('');
        fetchHandovers();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Employee-exit transfer failed');
    } finally {
      setExitSubmitting(false);
    }
  };

  const handleOpenActionModal = (handover, type) => {
    setActionModal({
      isOpen: true,
      handover,
      type,
      remarks: type === 'accept' ? 'Physical custody & QR barcodes verified on receipt.' : '',
      acknowledged: false,
      scannedDocIds: (handover.documents || []).map((d) => d._id),
      error: ''
    });
  };

  const handleCloseActionModal = () => {
    setActionModal({
      isOpen: false,
      handover: null,
      type: 'accept',
      remarks: '',
      acknowledged: false,
      scannedDocIds: [],
      error: ''
    });
  };

  const handleActionSubmit = async (e) => {
    e.preventDefault();
    if (!actionModal.handover) return;

    if (actionModal.type === 'accept' && !actionModal.acknowledged) {
      setActionModal((prev) => ({ ...prev, error: 'You must confirm physical receipt & 21 CFR Part 11 declaration.' }));
      return;
    }

    if (actionModal.type === 'reject' && !actionModal.remarks.trim()) {
      setActionModal((prev) => ({ ...prev, error: 'Regulatory justification is required for rejecting custody.' }));
      return;
    }

    try {
      setActionSubmitting(true);
      if (actionModal.type === 'accept') {
        const res = await handoverService.acceptHandover(
          actionModal.handover._id,
          actionModal.remarks,
          actionModal.scannedDocIds
        );
        if (res.success) {
          toast.success(`Handover ${actionModal.handover.handoverNumber} accepted & e-signed.`);
          handleCloseActionModal();
          fetchHandovers();
        }
      } else {
        const res = await handoverService.rejectHandover(actionModal.handover._id, actionModal.remarks.trim());
        if (res.success) {
          toast.warning(`Handover ${actionModal.handover.handoverNumber} rejected.`);
          handleCloseActionModal();
          fetchHandovers();
        }
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Custody action failed';
      setActionModal((prev) => ({ ...prev, error: msg }));
      toast.error(msg);
    } finally {
      setActionSubmitting(false);
    }
  };

  const handlePrintHandoverNote = (h) => {
    const win = window.open('', '_blank', 'width=800,height=650');
    if (!win) {
      window.print();
      return;
    }
    const docRows = (h.documents || [])
      .map(
        (d, idx) =>
          `<tr>
            <td style="padding:8px;border:1px solid #cbd5e1;">${idx + 1}</td>
            <td style="padding:8px;border:1px solid #cbd5e1;font-family:monospace;font-weight:bold;">${d.documentNumber}</td>
            <td style="padding:8px;border:1px solid #cbd5e1;">${d.title}</td>
            <td style="padding:8px;border:1px solid #cbd5e1;font-family:monospace;">${d.positionCode || d.storageLocation?.code || 'Vault'}</td>
          </tr>`
      )
      .join('');

    win.document.write(`
      <html>
        <head><title>Handover Note - ${h.handoverNumber}</title></head>
        <body style="font-family:sans-serif;padding:28px;color:#0f172a;">
          <div style="border-bottom:2px solid #0f172a;padding-bottom:12px;margin-bottom:16px;">
            <div style="font-size:11px;color:#ea580c;font-weight:700;text-transform:uppercase;">DocuShield · VidyaGxP Pharma Vault</div>
            <h1 style="margin:4px 0;font-size:20px;">Official Chain of Custody Handover Note (${h.handoverNumber})</h1>
            <div style="font-size:12px;color:#475569;">Type: <strong>${h.handoverType || 'Custodian Change'}</strong> · Status: <strong>${h.status}</strong></div>
          </div>
          <p style="font-size:13px;"><strong>From:</strong> ${h.previousCustodian?.name || '-'} &nbsp;|&nbsp; <strong>To:</strong> ${h.newCustodian?.name || '-'}</p>
          <p style="font-size:13px;"><strong>Reason:</strong> ${h.reason}</p>
          <table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:14px;">
            <thead><tr style="background:#f8fafc;"><th style="padding:8px;border:1px solid #cbd5e1;">#</th><th style="padding:8px;border:1px solid #cbd5e1;">Doc No.</th><th style="padding:8px;border:1px solid #cbd5e1;">Title</th><th style="padding:8px;border:1px solid #cbd5e1;">Vault Location</th></tr></thead>
            <tbody>${docRows}</tbody>
          </table>
          <div style="display:flex;justify-content:space-between;margin-top:48px;font-size:12px;">
            <div style="width:45%;border-top:1px solid #334155;padding-top:6px;">Relinquishing Signature (${h.previousCustodian?.name || ''})</div>
            <div style="width:45%;border-top:1px solid #334155;padding-top:6px;">Receiving Signature (${h.acceptanceSignature?.signedBy || h.newCustodian?.name || ''})</div>
          </div>
          <script>window.onload=function(){window.print();}</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Chain of Custody & Handovers</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Four handover protocols (Custodian Change, Physical, Location Transfer, Bulk) + Employee-Exit Helper & Printable Handover Notes.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setFilterMy(!filterMy)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition cursor-pointer ${
              filterMy ? 'bg-orange-50 border-orange-500 text-orange-800' : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            {filterMy ? 'Showing My Handovers' : 'Show All Handovers'}
          </button>
          {isManagerOrAdmin && (
            <button
              onClick={handleOpenExitModal}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg shadow-xs cursor-pointer"
            >
              <UserMinus className="w-3.5 h-3.5" /> Employee-Exit Helper
            </button>
          )}
          <button
            onClick={handleOpenCreateModal}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-lg shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Initiate Handover
          </button>
        </div>
      </div>

      {/* Handovers Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase text-[11px] font-semibold">
                <th className="py-3 px-4">Handover #</th>
                <th className="py-3 px-3">Type</th>
                <th className="py-3 px-4">Documents</th>
                <th className="py-3 px-3">From → To</th>
                <th className="py-3 px-3">Reason</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr><td colSpan="7" className="py-12 text-center text-slate-400">Loading handovers...</td></tr>
              ) : handovers.length === 0 ? (
                <tr><td colSpan="7" className="py-12 text-center text-slate-400">No custody handover transactions recorded.</td></tr>
              ) : (
                handovers.map((h) => {
                  const myId = String(user?._id || user?.id || '');
                  const recipientId = String(h.newCustodian?._id || h.newCustodian || '');
                  const isRecipient = recipientId === myId;
                  const canAct = h.status === 'Pending Acceptance' && (isRecipient || isManagerOrAdmin);
                  const hasPosChange = (h.documents || []).some((d) => d.isPositionChanged);

                  return (
                    <tr key={h._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                      <td className="py-3 px-4 font-mono font-bold text-orange-700 dark:text-orange-400 whitespace-nowrap">
                        <div>{h.handoverNumber}</div>
                        {h.isEmployeeExit && (
                          <span className="text-[10px] font-sans px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">
                            Employee Exit
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {h.handoverType || 'Custodian Change'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                        <div>{h.documents?.map((d) => d.documentNumber).join(', ') || '1 Record'}</div>
                        {hasPosChange && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded mt-0.5">
                            <Tag className="w-2.5 h-2.5" /> Position changed
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                        <span>{h.previousCustodian?.name}</span> → <span className="font-semibold text-orange-700 dark:text-orange-400">{h.newCustodian?.name}</span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-400 truncate max-w-xs">{h.reason}</td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          h.status === 'Accepted'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : h.status === 'Rejected'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}>
                          {h.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handlePrintHandoverNote(h)}
                            title="Print Handover Note PDF"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          {canAct && (
                            <>
                              <button
                                onClick={() => handleOpenActionModal(h, 'accept')}
                                className="px-2.5 py-1 bg-orange-600 hover:bg-orange-700 text-white rounded text-[11px] font-semibold transition cursor-pointer flex items-center gap-1"
                              >
                                <ShieldCheck className="w-3.5 h-3.5" /> Accept
                              </button>
                              <button
                                onClick={() => handleOpenActionModal(h, 'reject')}
                                className="px-2.5 py-1 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded text-[11px] font-semibold transition cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Initiate Handover (4 Types) */}
      {showModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl my-auto max-h-[calc(100vh-2rem)] overflow-y-auto animate-modal-pop">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Initiate Chain of Custody Handover</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Handover Type *</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {HANDOVER_TYPES.map((t) => (
                    <button
                      type="button"
                      key={t}
                      onClick={() => setHandoverType(t)}
                      className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold cursor-pointer transition ${
                        handoverType === t
                          ? 'bg-orange-600 text-white border-orange-600'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Select Documents for Transfer *</label>
                <div className="max-h-36 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-lg p-2 space-y-1 bg-slate-50 dark:bg-slate-800">
                  {availableDocs.map((doc) => (
                    <label key={doc._id} className="flex items-center gap-2 p-1 hover:bg-white dark:hover:bg-slate-700 rounded cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedDocIds.includes(doc._id)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedDocIds([...selectedDocIds, doc._id]);
                          else setSelectedDocIds(selectedDocIds.filter((id) => id !== doc._id));
                        }}
                        className="rounded text-orange-600 border-slate-300"
                      />
                      <span className="font-mono font-bold text-orange-700 dark:text-orange-400">{doc.documentNumber}</span>
                      <span className="text-slate-700 dark:text-slate-200 truncate">{doc.title}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Designate Receiving Custodian / Holder *</label>
                <select
                  required
                  value={targetCustodianId}
                  onChange={(e) => setTargetCustodianId(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white"
                >
                  <option value="">-- Select Recipient Personnel --</option>
                  {usersList.filter((u) => u._id !== user?._id).map((u) => (
                    <option key={u._id} value={u._id}>{u.name} ({u.role} - {u.department})</option>
                  ))}
                </select>
              </div>

              {handoverType === 'Location Transfer' && (
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Target Vault Set *</label>
                  <select
                    required
                    value={targetLocationId}
                    onChange={(e) => setTargetLocationId(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white"
                  >
                    <option value="">-- Select Destination Set --</option>
                    {locationsList.map((l) => (
                      <option key={l._id} value={l._id}>{l.setCode || l.code} ({l.currentOccupancy}/{l.capacity})</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Regulatory Transfer Reason *</label>
                <textarea
                  required
                  rows="2"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Reassigned to Production Lead for annual batch auditing"
                  className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white"
                ></textarea>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg font-semibold cursor-pointer">Cancel</button>
                <button type="submit" disabled={submitting || selectedDocIds.length === 0 || !targetCustodianId} className="px-4 py-1.5 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-lg disabled:opacity-50 cursor-pointer">
                  {submitting ? 'Initiating...' : 'Submit Handover'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Modal: Employee-Exit Bulk Custody Transfer Helper (PDF Slide 32) */}
      {showExitModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 space-y-4 shadow-2xl my-auto max-h-[calc(100vh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <UserMinus className="w-4 h-4 text-orange-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Employee-Exit Custody Helper</h3>
              </div>
              <button onClick={() => setShowExitModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
            <p className="text-xs text-slate-500">
              Moves every active document record held under a departing custodian into a single signed bulk handover.
            </p>
            <form onSubmit={handleEmployeeExitSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Departing Employee *</label>
                <select required value={departingUserId} onChange={(e) => setDepartingUserId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white">
                  <option value="">-- Select Departing Custodian --</option>
                  {usersList.map((u) => <option key={u._id} value={u._id}>{u.name} ({u.role})</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">New Accountable Custodian *</label>
                <select required value={exitNewCustodianId} onChange={(e) => setExitNewCustodianId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white">
                  <option value="">-- Select Incoming Custodian --</option>
                  {usersList.filter((u) => u._id !== departingUserId).map((u) => <option key={u._id} value={u._id}>{u.name} ({u.role})</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Offboarding Justification *</label>
                <input type="text" required value={exitReason} onChange={(e) => setExitReason(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowExitModal(false)} className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-xl font-semibold cursor-pointer">Cancel</button>
                <button type="submit" disabled={exitSubmitting} className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl cursor-pointer">
                  {exitSubmitting ? 'Transferring...' : 'Transfer All Custody'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Modal: 21 CFR Part 11 Accept / Reject + QR Scan Verification */}
      {actionModal.isOpen && actionModal.handover && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl my-auto max-h-[calc(100vh-2rem)] overflow-y-auto animate-modal-pop">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  actionModal.type === 'accept' ? 'bg-orange-100 text-orange-700' : 'bg-rose-100 text-rose-700'
                }`}>
                  {actionModal.type === 'accept' ? <ShieldCheck className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {actionModal.type === 'accept' ? 'Accept & E-Sign Handover' : 'Reject Handover'}
                  </h3>
                  <p className="text-[11px] text-slate-500">{actionModal.handover.handoverNumber} · {actionModal.handover.handoverType}</p>
                </div>
              </div>
              <button type="button" onClick={handleCloseActionModal} className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer">✕</button>
            </div>

            {actionModal.error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-700 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{actionModal.error}</span>
              </div>
            )}

            <form onSubmit={handleActionSubmit} className="space-y-4 text-xs">
              {actionModal.type === 'accept' ? (
                <>
                  <div className="space-y-1.5">
                    <div className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5 text-orange-600" /> Receiver Physical QR Verification:
                    </div>
                    <div className="max-h-32 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl p-2 space-y-1 bg-slate-50 dark:bg-slate-800">
                      {(actionModal.handover.documents || []).map((doc) => {
                        const checked = actionModal.scannedDocIds.includes(doc._id);
                        return (
                          <label key={doc._id} className="flex items-center justify-between p-1.5 bg-white dark:bg-slate-900 rounded-lg cursor-pointer">
                            <span className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const next = e.target.checked
                                    ? [...actionModal.scannedDocIds, doc._id]
                                    : actionModal.scannedDocIds.filter((id) => id !== doc._id);
                                  setActionModal((prev) => ({ ...prev, scannedDocIds: next }));
                                }}
                                className="rounded text-orange-600"
                              />
                              <span className="font-mono font-bold text-slate-900 dark:text-white">{doc.documentNumber}</span>
                            </span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${checked ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                              {checked ? 'QR Verified' : 'Missing'}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="p-3 bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 rounded-xl space-y-2">
                    <label className="flex items-start gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={actionModal.acknowledged}
                        onChange={(e) => setActionModal((prev) => ({ ...prev, acknowledged: e.target.checked, error: '' }))}
                        className="mt-0.5 rounded border-orange-300 text-orange-600 cursor-pointer"
                      />
                      <span className="text-[11px] font-semibold text-orange-900 dark:text-orange-200">
                        I confirm physical receipt & assume 21 CFR Part 11 accountability for the verified records *
                      </span>
                    </label>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Acceptance Remarks</label>
                    <textarea rows="2" value={actionModal.remarks} onChange={(e) => setActionModal((prev) => ({ ...prev, remarks: e.target.value }))} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white" />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Regulatory Rejection Justification *</label>
                  <textarea required rows="3" value={actionModal.remarks} onChange={(e) => setActionModal((prev) => ({ ...prev, remarks: e.target.value, error: '' }))} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white" />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={handleCloseActionModal} className="px-3.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg font-medium cursor-pointer">Cancel</button>
                <button
                  type="submit"
                  disabled={actionSubmitting || (actionModal.type === 'accept' && !actionModal.acknowledged)}
                  className={`px-4 py-1.5 text-white font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                    actionModal.type === 'accept' ? 'bg-orange-600 hover:bg-orange-700' : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {actionSubmitting ? 'Processing...' : actionModal.type === 'accept' ? <><ShieldCheck className="w-4 h-4" /> Accept & E-Sign</> : <><XCircle className="w-4 h-4" /> Confirm Reject</>}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
