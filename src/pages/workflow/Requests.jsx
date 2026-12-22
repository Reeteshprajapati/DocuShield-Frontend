import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { FileText, Plus, Clock, CheckCircle, XCircle, Search, Filter } from 'lucide-react';
import { requestService, documentService } from '../../services';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../context/ToastContext';

export const Requests = () => {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Role-based request types definition
  const roleRequestTypes = useMemo(() => {
    const role = user?.role || 'User';

    // Admin, QA Manager, QA, Document Controller: Full Access
    if (['Admin', 'QA Manager', 'QA', 'Document Controller'].includes(role)) {
      return [
        { value: 'Print', label: 'Print Controlled Copy' },
        { value: 'Download', label: 'Download Controlled PDF' },
        { value: 'Checkout', label: 'Physical Binder Checkout' },
        { value: 'Controlled-Copy', label: 'Controlled Official Issuance' },
        { value: 'Custody Change', label: 'Custody Transfer' },
        { value: 'Document Change', label: 'Document Revision Request' }
      ];
    }

    // Department Head: Operational, Issuance & Revision
    if (role === 'Department Head') {
      return [
        { value: 'Print', label: 'Print Controlled Copy' },
        { value: 'Download', label: 'Download Controlled PDF' },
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
        { value: 'Print', label: 'Print Controlled Copy' }
      ];
    }

    // General User / Operator / Employee: Basic Operational Requests (Print & Physical Checkout)
    return [
      { value: 'Print', label: 'Print Controlled Copy' },
      { value: 'Checkout', label: 'Physical Binder Checkout' }
    ];
  }, [user?.role]);

  // New Request Modal
  const [showModal, setShowModal] = useState(false);
  const [availableDocs, setAvailableDocs] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [requestType, setRequestType] = useState('Print');
  const [reason, setReason] = useState('');
  const [urgency, setUrgency] = useState('Normal');

  useEffect(() => {
    if (roleRequestTypes.length > 0 && !roleRequestTypes.some(t => t.value === requestType)) {
      setRequestType(roleRequestTypes[0].value);
    }
  }, [roleRequestTypes]);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      const res = await requestService.getRequests({ type: typeFilter, status: statusFilter });
      if (res.success && res.data) {
        setRequests(res.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [typeFilter, statusFilter]);

  const handleOpenModal = async () => {
    try {
      const res = await documentService.getDocuments({ limit: 50 });
      if (res.success) setAvailableDocs(res.data || []);
      setShowModal(true);
    } catch (e) {
      console.error(e);
    }
  };

  const formatRequestType = (type) => {
    switch (type) {
      case 'Print':
        return { label: 'Print Controlled Copy', color: 'bg-blue-50 text-blue-700 border-blue-200' };
      case 'Download':
        return { label: 'Controlled Download', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
      case 'Checkout':
        return { label: 'Physical Checkout', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
      case 'Controlled-Copy':
        return { label: 'Official Issuance', color: 'bg-purple-50 text-purple-700 border-purple-200' };
      case 'Custody Change':
      case 'Custody Transfer':
        return { label: 'Custody Transfer', color: 'bg-orange-50 text-orange-700 border-orange-200' };
      case 'Document Change':
        return { label: 'Revision Request', color: 'bg-amber-50 text-amber-700 border-amber-200' };
      default:
        return { label: type || 'General', color: 'bg-slate-50 text-slate-700 border-slate-200' };
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDocId || !reason) return;

    try {
      const res = await requestService.createRequest({
        documentId: selectedDocId,
        requestType,
        reason,
        urgency
      });
      if (res.success) {
        toast.success(`Request ${res.data?.requestNumber || ''} submitted successfully`);
        setShowModal(false);
        setSelectedDocId('');
        setReason('');
        fetchRequests();
      }
    } catch (err) {
      const errMsg = err.response?.data?.errors?.join(', ') || err.response?.data?.message || 'Failed to submit request';
      alert(errMsg);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget?._id) return;
    try {
      setCancelling(true);
      const res = await requestService.cancelRequest(cancelTarget._id);
      if (res.success) {
        toast.success(`Request ${cancelTarget.requestNumber || ''} cancelled`);
        setCancelTarget(null);
        fetchRequests();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cancel failed');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Document Operational Requests</h1>
          <p className="text-xs text-slate-500">
            Submit and govern controlled print copies, electronic downloads, and physical checkout requests.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
          >
            <option value="">All Request Types</option>
            <option value="Print">Print Controlled Copy</option>
            <option value="Download">Controlled Download</option>
            <option value="Checkout">Physical Binder Checkout</option>
            <option value="Controlled-Copy">Controlled Official Issuance</option>
            <option value="Custody Change">Custody Transfer</option>
            <option value="Document Change">Document Revision Request</option>
          </select>
          <button
            onClick={handleOpenModal}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-lg shadow-sm"
          >
            <Plus className="w-4 h-4" /> New Request
          </button>
        </div>
      </div>

      {/* Requests Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-400 uppercase text-[11px] font-semibold">
                <th className="py-3 px-4">Req #</th>
                <th className="py-3 px-4">Document</th>
                <th className="py-3 px-3">Type</th>
                <th className="py-3 px-3">Requester</th>
                <th className="py-3 px-3">Urgency</th>
                <th className="py-3 px-3">Reason</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Submitted</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-400">Loading requests...</td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-400">No requests found.</td>
                </tr>
              ) : (
                requests.map((r) => {
                  const canCancel = r.status === 'Pending' && (String(r.requester?._id) === String(user?._id) || user?.role === 'Admin');
                  return (
                    <tr key={r._id} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4 font-mono font-bold text-orange-700 whitespace-nowrap">{r.requestNumber}</td>
                      <td className="py-3 px-4 font-medium text-slate-900 truncate max-w-xs">
                        <div className="font-mono font-bold text-slate-800">{r.document?.documentNumber}</div>
                        <div className="text-[11px] text-slate-500 truncate">{r.document?.title}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {(() => {
                          const typeMeta = formatRequestType(r.requestType);
                          return (
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${typeMeta.color}`}>
                              {typeMeta.label}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="py-3 px-3 text-slate-700">{r.requester?.name}</td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          r.urgency === 'Urgent' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-700'
                        }`}>
                          {r.urgency}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 truncate max-w-[200px]">{r.reason}</td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          r.status === 'Approved'
                            ? 'bg-orange-50 text-orange-800 border border-orange-200'
                            : r.status === 'Rejected'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : r.status === 'Cancelled'
                            ? 'bg-slate-100 text-slate-600 border-slate-300'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-500">{new Date(r.createdAt).toLocaleDateString()}</td>
                      <td className="py-3 px-4 text-right">
                        {canCancel ? (
                          <button
                            onClick={() => setCancelTarget(r)}
                            className="px-2.5 py-1 text-rose-600 hover:bg-rose-50 rounded text-[11px] font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-mono">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Request Modal */}
      {showModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl my-auto max-h-[calc(100vh-2rem)] overflow-y-auto animate-modal-pop">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">New Document Request</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Document *</label>
                <select
                  required
                  value={selectedDocId}
                  onChange={(e) => setSelectedDocId(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- Select Document --</option>
                  {availableDocs.map(d => (
                    <option key={d._id} value={d._id}>
                      {d.documentNumber} - {d.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">Request Type *</label>
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800">
                    Role: {user?.role || 'User'}
                  </span>
                </div>
                <select
                  value={requestType}
                  onChange={(e) => setRequestType(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  {roleRequestTypes.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Urgency</label>
                <select
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Normal">Normal</option>
                  <option value="Urgent">Urgent</option>
                  <option value="Low">Low</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">GxP Justification Reason *</label>
                <textarea
                  required
                  rows="3"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="State clinical or manufacturing need..."
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                ></textarea>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded-lg text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-lg"
                >
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
      {/* Cancel Request Confirmation Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <XCircle className="w-4 h-4 text-rose-600" />
                <h3 className="text-sm font-bold text-slate-900">Cancel Request</h3>
              </div>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="text-xs text-slate-600 space-y-2">
              <p>Are you sure you want to cancel this request?</p>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="font-mono font-bold text-orange-700">{cancelTarget.requestNumber}</div>
                <div className="font-medium text-slate-800 truncate">
                  {cancelTarget.document?.documentNumber} — {cancelTarget.document?.title}
                </div>
                <div className="text-[11px] text-slate-500">Type: {cancelTarget.requestType}</div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setCancelTarget(null)}
                className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-700 text-xs font-medium hover:bg-slate-50 cursor-pointer"
              >
                Keep Request
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={handleConfirmCancel}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg shadow-xs disabled:opacity-60 cursor-pointer"
              >
                {cancelling ? 'Cancelling...' : 'Yes, Cancel Request'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

