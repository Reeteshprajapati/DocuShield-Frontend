import React, { useState, useEffect } from 'react';
import { Tag, QrCode, CheckCircle2, Printer, RefreshCw, ArrowRight, ShieldCheck } from 'lucide-react';
import { storageService } from '../../services';
import { toast } from '../../context/ToastContext';

export const RelabelTasks = () => {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [scanningItemId, setScanningItemId] = useState(null);

  const fetchTasks = async () => {
    try {
      setLoading(true);
      const res = await storageService.getRelabelTasks(statusFilter ? { status: statusFilter } : {});
      if (res.success && res.data) {
        setTasks(res.data);
      }
    } catch (err) {
      console.error('Failed to fetch relabel tasks:', err);
      toast.error('Failed to load re-label tasks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, [statusFilter]);

  const handleVerifyScan = async (taskId, item) => {
    try {
      setScanningItemId(item.document);
      const res = await storageService.scanRelabelItem(taskId, {
        documentId: item.document,
        qrPayload: item.documentNumber
      });
      if (res.success) {
        toast.success(res.message || `Verified sticker ${item.newCode} on ${item.documentNumber}`);
        fetchTasks();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Scan verification failed');
    } finally {
      setScanningItemId(null);
    }
  };

  const handlePrintBatchLabels = (task) => {
    const printWindow = window.open('', '_blank', 'width=800,height=600');
    if (!printWindow) {
      window.print();
      return;
    }
    const itemsHtml = (task.items || [])
      .map(
        (item) => `
        <div style="border:2px solid #0f172a;border-radius:10px;padding:12px;margin-bottom:10px;page-break-inside:avoid;">
          <div style="font-size:10px;color:#64748b;text-transform:uppercase;font-weight:700;">DocuShield Re-Label Sticker · ${task.taskNumber}</div>
          <div style="font-size:16px;font-weight:800;font-family:monospace;margin:4px 0;">${item.documentNumber}</div>
          <div style="font-size:12px;color:#334155;margin-bottom:6px;">${item.title || ''}</div>
          <div style="font-size:13px;font-family:monospace;background:#f1f5f9;padding:6px 10px;border-radius:6px;">
            <span style="text-decoration:line-through;color:#dc2626;">${item.oldCode}</span>
            &nbsp;→&nbsp;
            <strong style="color:#0f766e;">${item.newCode}</strong>
          </div>
        </div>`
      )
      .join('');

    printWindow.document.write(`
      <html>
        <head><title>Re-label Batch Sheet - ${task.taskNumber}</title></head>
        <body style="font-family:sans-serif;padding:24px;">
          <h2>Batch Position Re-label Sheet (${task.setCode})</h2>
          <p style="font-size:12px;color:#475569;">Trigger: ${task.triggerReason} · ${task.reasonDetails || ''}</p>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">${itemsHtml}</div>
          <script>window.onload = function() { window.print(); }</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Tag className="w-5 h-5 text-orange-600" />
            Physical Re-label Tasks
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Generated automatically when set positions renumber on permanent removal or insert-at-position. Closes only when each binder is scanned.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 dark:text-white"
          >
            <option value="">All Re-label Tasks</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>
          <button
            onClick={fetchTasks}
            className="p-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 text-slate-600 dark:text-slate-300 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-400">Loading physical re-label tasks...</div>
      ) : tasks.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <div className="text-sm font-bold text-slate-800 dark:text-white">All Set Positions Synchronized</div>
          <p className="text-xs text-slate-500">
            No pending re-label tasks. Whenever a record is permanently removed or inserted mid-set, re-label stickers appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {tasks.map((task) => {
            const doneCount = (task.items || []).filter((i) => i.scannedVerified).length;
            const totalCount = (task.items || []).length;
            return (
              <div key={task._id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-orange-700 dark:text-orange-400">{task.taskNumber}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono">
                        Set: {task.setCode}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        task.status === 'Completed'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : task.status === 'In Progress'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}>
                        {task.status} ({doneCount}/{totalCount})
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      <strong>{task.triggerReason}:</strong> {task.reasonDetails || 'Gap-closure automatic renumbering'}
                    </p>
                  </div>

                  <button
                    onClick={() => handlePrintBatchLabels(task)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print Batch Label Sheet
                  </button>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(task.items || []).map((item) => (
                    <div key={item.document} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="font-mono font-bold text-slate-900 dark:text-white">{item.documentNumber}</div>
                        <div className="text-[11px] text-slate-500">{item.title}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1.5 font-mono text-[11px] bg-slate-50 dark:bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700">
                          <span className="line-through text-rose-500">{item.oldCode}</span>
                          <ArrowRight className="w-3 h-3 text-slate-400" />
                          <span className="font-bold text-teal-700 dark:text-teal-400">{item.newCode}</span>
                        </div>
                        {item.scannedVerified ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800">
                            <ShieldCheck className="w-3.5 h-3.5" /> Verified
                          </span>
                        ) : (
                          <button
                            onClick={() => handleVerifyScan(task._id, item)}
                            disabled={scanningItemId === item.document}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold text-[11px] cursor-pointer disabled:opacity-50"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            {scanningItemId === item.document ? 'Verifying...' : 'Scan New Sticker'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
