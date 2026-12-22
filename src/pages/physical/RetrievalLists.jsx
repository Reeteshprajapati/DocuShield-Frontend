import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ClipboardList,
  Plus,
  QrCode,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  RotateCcw,
  Lock,
  Printer,
  FileCheck2,
  MapPin,
  Search
} from 'lucide-react';
import { retrievalService, storageService } from '../../services';
import { toast } from '../../context/ToastContext';

const formatDuration = (fromDate) => {
  if (!fromDate) return '—';
  const diffMs = Math.max(0, Date.now() - new Date(fromDate).getTime());
  const mins = Math.floor(diffMs / 60000);
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return hrs > 0 ? `${hrs}h ${remMins}m` : `${remMins}m`;
};

export const RetrievalLists = () => {
  const [lists, setLists] = useState([]);
  const [selectedList, setSelectedList] = useState(null);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [, setTick] = useState(0);

  // Create modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [title, setTitle] = useState('');
  const [auditorName, setAuditorName] = useState('');
  const [inspectionRef, setInspectionRef] = useState('');
  const [rawInputText, setRawInputText] = useState('');

  // Handoff modal
  const [showHandoffModal, setShowHandoffModal] = useState(false);
  const [auditorSigName, setAuditorSigName] = useState('');
  const [handoffPassword, setHandoffPassword] = useState('');
  const [handoffRemarks, setHandoffRemarks] = useState('');

  // Return Wrong-Set state
  const [scanInput, setScanInput] = useState('');
  const [returnTargetLocId, setReturnTargetLocId] = useState('');
  const [wrongSetPrompt, setWrongSetPrompt] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  const loadData = async (focusId = null) => {
    try {
      setLoading(true);
      const [listRes, locRes] = await Promise.all([
        retrievalService.getLists(),
        storageService.getLocations()
      ]);
      if (locRes.success) setLocations(locRes.data || []);
      if (listRes.success && Array.isArray(listRes.data)) {
        setLists(listRes.data);
        const targetId = focusId || selectedList?._id || listRes.data[0]?._id;
        if (targetId) {
          const det = await retrievalService.getListById(targetId);
          if (det.success) setSelectedList(det.data);
        }
      }
    } catch (err) {
      toast.error('Failed to load retrieval pick lists.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectList = async (id) => {
    try {
      const res = await retrievalService.getListById(id);
      if (res.success) setSelectedList(res.data);
    } catch (err) {
      toast.error('Could not load retrieval list details.');
    }
  };

  const handleCreateList = async (e) => {
    e.preventDefault();
    try {
      const res = await retrievalService.createList({
        title,
        auditorName,
        inspectionRef,
        rawInputText
      });
      if (res.success) {
        toast.success('Walking-order retrieval pick list generated.');
        setShowCreateModal(false);
        setTitle('');
        setAuditorName('');
        setInspectionRef('');
        setRawInputText('');
        loadData(res.data?._id);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create retrieval list.');
    }
  };

  const handlePickItem = async (itemId, markMissing = false) => {
    if (!selectedList) return;
    try {
      const res = await retrievalService.scanPickItem(selectedList._id, {
        itemId,
        scannedCode: scanInput,
        markMissing
      });
      if (res.success) {
        toast.success(markMissing ? 'Marked item misplaced during picking.' : 'Binder picked & verified.');
        setScanInput('');
        loadData(selectedList._id);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Pick scan failed.');
    }
  };

  const handleHandoffSubmit = async (e) => {
    e.preventDefault();
    if (!selectedList) return;
    try {
      const res = await retrievalService.handToAuditor(selectedList._id, {
        password: handoffPassword,
        auditorSignatureName: auditorSigName || selectedList.auditorName,
        remarks: handoffRemarks
      });
      if (res.success) {
        toast.success('Binders handed to auditor. Audit timer started.');
        setShowHandoffModal(false);
        setHandoffPassword('');
        setAuditorSigName('');
        setHandoffRemarks('');
        loadData(selectedList._id);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Handoff failed.');
    }
  };

  const handleReturnItem = async (itemId, confirmMove = false) => {
    if (!selectedList) return;
    try {
      const res = await retrievalService.scanReturnItem(selectedList._id, {
        itemId,
        returnLocationId: returnTargetLocId || undefined,
        confirmMove,
        reason: confirmMove ? 'Relocated at shelf return from audit retrieval' : ''
      });
      if (res.success) {
        toast.success('Binder scanned back into physical vault.');
        setWrongSetPrompt(null);
        setReturnTargetLocId('');
        loadData(selectedList._id);
      }
    } catch (err) {
      const data = err.response?.data;
      if (err.response?.status === 409 && data?.wrongSet) {
        setWrongSetPrompt({ itemId, ...data });
      } else {
        toast.error(data?.message || 'Return scan failed.');
      }
    }
  };

  const handleCloseList = async () => {
    if (!selectedList) return;
    try {
      const res = await retrievalService.closeList(selectedList._id);
      if (res.success) {
        toast.success('Audit retrieval list verified & closed.');
        loadData(selectedList._id);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot close retrieval list.');
    }
  };

  const handlePrintDigitalAuditPack = async () => {
    if (!selectedList) return;
    try {
      const res = await retrievalService.getDigitalAuditPack(selectedList._id);
      if (!res.success) return;
      const pack = res.data;
      const win = window.open('', '_blank', 'width=920,height=720');
      if (!win) return;
      const rows = (pack.documents || [])
        .map(
          (d) => `<tr>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-family:monospace;font-weight:700;">${d.documentNumber}</td>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${d.title}</td>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-family:monospace;">${d.positionCode}</td>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${d.pickStatus}</td>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-size:10px;color:#b45309;">${d.watermark}</td>
          </tr>`
        )
        .join('');
      win.document.write(`<html><head><title>Digital Audit Pack - ${pack.listNumber}</title></head>
        <body style="font-family:sans-serif;padding:24px;">
          <div style="border-bottom:2px solid #ea580c;padding-bottom:10px;margin-bottom:16px;">
            <div style="font-size:11px;font-weight:700;color:#ea580c;text-transform:uppercase;">DocuShield Watermarked Digital Audit Pack</div>
            <h1 style="margin:4px 0;font-size:20px;">${pack.listNumber}: ${pack.title}</h1>
            <div style="font-size:12px;color:#475569;">Auditor: <strong>${pack.auditorName}</strong> • Inspection Ref: ${pack.inspectionRef || 'N/A'} • Generated: ${new Date(pack.generatedAt).toLocaleString()}</div>
          </div>
          <table style="width:100%;border-collapse:collapse;font-size:12px;text-align:left;">
            <thead><tr style="background:#f8fafc;border-bottom:2px solid #cbd5e1;">
              <th style="padding:8px;">Doc #</th><th style="padding:8px;">Title</th><th style="padding:8px;">Position</th><th style="padding:8px;">Status</th><th style="padding:8px;">Copy Watermark</th>
            </tr></thead>
            <tbody>${rows}</tbody>
          </table>
          <script>window.print();</script>
        </body></html>`);
      win.document.close();
    } catch (err) {
      toast.error('Failed to prepare Digital Audit Pack.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Auditor Retrieval & Pick Lists
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Bulk inspector request intake, walking-order shelf picking, auditor timer tracking, and 100% return gate.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-1.5 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" /> New Audit Pick List
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left List */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 pb-2 border-b border-slate-100 dark:border-slate-800">
            Retrieval Queue ({lists.length})
          </h2>
          {loading ? (
            <p className="text-xs text-slate-400 py-6 text-center">Loading pick lists...</p>
          ) : lists.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No retrieval pick lists yet.</p>
          ) : (
            <div className="space-y-2 max-h-[600px] overflow-y-auto">
              {lists.map((l) => (
                <div
                  key={l._id}
                  onClick={() => selectList(l._id)}
                  className={`p-3 rounded-xl border text-xs cursor-pointer transition ${
                    selectedList?._id === l._id
                      ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-orange-700 dark:text-orange-400">{l.listNumber}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {l.status}
                    </span>
                  </div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-1 truncate">{l.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5 flex items-center justify-between">
                    <span>Auditor: {l.auditorName}</span>
                    <span>{l.items?.length || 0} items</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Active Pick List Workspace */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-5">
          {selectedList ? (
            <>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-orange-700 dark:text-orange-400">{selectedList.listNumber}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300">
                      {selectedList.status}
                    </span>
                    {selectedList.status === 'With Auditor' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-100 text-amber-900">
                        <Clock className="w-3 h-3" /> Elapsed: {formatDuration(selectedList.handedToAuditorAt)}
                      </span>
                    )}
                  </div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white mt-1">{selectedList.title}</h2>
                  <p className="text-xs text-slate-500">
                    Inspector: <strong>{selectedList.auditorName}</strong>
                    {selectedList.inspectionRef ? ` • Ref: ${selectedList.inspectionRef}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrintDigitalAuditPack}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-orange-600" /> Digital Audit Pack
                  </button>
                  {['Draft', 'Picking'].includes(selectedList.status) && (
                    <button
                      type="button"
                      onClick={() => setShowHandoffModal(true)}
                      className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" /> Hand to Auditor
                    </button>
                  )}
                  {selectedList.status !== 'Closed' && (
                    <button
                      type="button"
                      onClick={handleCloseList}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Close Audit
                    </button>
                  )}
                </div>
              </div>

              {/* Scanner / Set Selector Bar */}
              {selectedList.status !== 'Closed' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Optional Barcode / QR Verification Filter (Picker Mode)
                    </label>
                    <input
                      type="text"
                      value={scanInput}
                      onChange={(e) => setScanInput(e.target.value)}
                      placeholder="Scan doc # before clicking Pick..."
                      className="w-full px-3 py-1.5 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Scanned Shelf Set on Return (Return Mode Wrong-Set Check)
                    </label>
                    <select
                      value={returnTargetLocId}
                      onChange={(e) => setReturnTargetLocId(e.target.value)}
                      className="w-full px-3 py-1.5 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="">Same Original Position (Default)</option>
                      {locations.map((loc) => (
                        <option key={loc._id} value={loc._id}>{loc.code}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {wrongSetPrompt && (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs space-y-2">
                  <div className="font-bold text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" /> Wrong Set Detected!
                  </div>
                  <p className="text-rose-700 dark:text-rose-200">{wrongSetPrompt.message}</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setWrongSetPrompt(null);
                        setReturnTargetLocId('');
                      }}
                      className="px-3 py-1.5 bg-white border border-rose-300 rounded-lg font-semibold text-rose-700 cursor-pointer"
                    >
                      Put back at {wrongSetPrompt.expectedPositionCode}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReturnItem(wrongSetPrompt.itemId, true)}
                      className="px-3 py-1.5 bg-rose-600 text-white rounded-lg font-semibold cursor-pointer"
                    >
                      Record Permanent Move to {wrongSetPrompt.scannedSetCode}
                    </button>
                  </div>
                </div>
              )}

              {/* Walking Order Pick List Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-400">
                      <th className="py-2 pr-2">#</th>
                      <th className="py-2 pr-2">Requested Query / Match</th>
                      <th className="py-2 pr-2">Walking-Order Position</th>
                      <th className="py-2 pr-2">Status</th>
                      <th className="py-2 text-right">Mode Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {selectedList.items?.map((item, idx) => (
                      <tr key={item._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 pr-2 font-mono text-slate-400">{idx + 1}</td>
                        <td className="py-2.5 pr-2">
                          <div className="font-mono font-bold text-slate-900 dark:text-white">
                            {item.document?.documentNumber || item.requestedQuery}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate max-w-[220px]">
                            {item.document?.title || item.notes}
                          </div>
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {item.matchConfidence} ({item.matchScore}%)
                          </span>
                        </td>
                        <td className="py-2.5 pr-2 font-mono font-semibold text-orange-700 dark:text-orange-400">
                          {item.positionCode}
                        </td>
                        <td className="py-2.5 pr-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            item.pickStatus === 'Returned'
                              ? 'bg-emerald-50 text-emerald-700'
                              : item.pickStatus === 'With Auditor'
                              ? 'bg-amber-50 text-amber-800'
                              : item.pickStatus === 'Picked'
                              ? 'bg-sky-50 text-sky-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}>
                            {item.pickStatus}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          {selectedList.status !== 'Closed' && item.document && (
                            <div className="flex items-center justify-end gap-1.5">
                              {item.pickStatus === 'Pending' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handlePickItem(item._id, false)}
                                    className="px-2.5 py-1 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-[11px] font-semibold cursor-pointer"
                                  >
                                    Scan Pick
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handlePickItem(item._id, true)}
                                    className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold cursor-pointer"
                                  >
                                    Missing
                                  </button>
                                </>
                              )}
                              {['Picked', 'With Auditor'].includes(item.pickStatus) && (
                                <button
                                  type="button"
                                  onClick={() => handleReturnItem(item._id, false)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" /> Scan Return
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="p-12 text-center text-xs text-slate-400">
              Select or create an Auditor Retrieval Pick List to begin inspection retrieval.
            </div>
          )}
        </div>
      </div>

      {/* Create Retrieval Pick List Modal */}
      {showCreateModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleCreateList}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-5 space-y-4 shadow-2xl my-auto max-h-[calc(100vh-2rem)] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-orange-600" /> New Auditor Retrieval Pick List
              </h3>
              <button type="button" onClick={() => setShowCreateModal(false)} className="text-slate-400 cursor-pointer">✕</button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Audit / Inspection Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. USFDA PAI Batch & SOP Retrieval Day 1"
                  className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Auditor / Inspector Name *</label>
                  <input
                    type="text"
                    required
                    value={auditorName}
                    onChange={(e) => setAuditorName(e.target.value)}
                    placeholder="e.g. FDA Inspector John Doe"
                    className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Inspection Ref #</label>
                  <input
                    type="text"
                    value={inspectionRef}
                    onChange={(e) => setInspectionRef(e.target.value)}
                    placeholder="e.g. INSP-2026-04"
                    className="w-full px-3 py-1.5 font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Paste Document Numbers, Batch Numbers, or CSV List (One per line or comma-separated) *
                </label>
                <textarea
                  rows="5"
                  required
                  value={rawInputText}
                  onChange={(e) => setRawInputText(e.target.value)}
                  placeholder={'SOP-QA-001\nBMR-PCM-2026-014\nParacetamol Validation'}
                  className="w-full px-3 py-2 font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreateModal(false)} className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs">Cancel</button>
              <button type="submit" className="px-4 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-xs font-semibold">
                Match & Sort Pick List
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Hand to Auditor E-Sign Modal */}
      {showHandoffModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleHandoffSubmit}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-5 space-y-4 shadow-2xl my-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Hand Binders to Auditor (Start Timer)</h3>
              <button type="button" onClick={() => setShowHandoffModal(false)} className="text-slate-400 cursor-pointer">✕</button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Auditor / Recipient Signature Name *</label>
                <input
                  type="text"
                  required
                  value={auditorSigName}
                  onChange={(e) => setAuditorSigName(e.target.value)}
                  placeholder={selectedList?.auditorName || 'Inspector name'}
                  className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Archivist Account Password (21 CFR Part 11)</label>
                <input
                  type="password"
                  value={handoffPassword}
                  onChange={(e) => setHandoffPassword(e.target.value)}
                  placeholder="Verify password"
                  className="w-full px-3 py-1.5 font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Handoff Remarks</label>
                <input
                  type="text"
                  value={handoffRemarks}
                  onChange={(e) => setHandoffRemarks(e.target.value)}
                  placeholder="Delivered to Inspection War Room 2"
                  className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowHandoffModal(false)} className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs">Cancel</button>
              <button type="submit" className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold">
                Confirm Handoff & Start Timer
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}
    </div>
  );
};
