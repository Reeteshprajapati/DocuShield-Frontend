import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Search, FileText, MapPin, Compass, X } from 'lucide-react';
import { Sidebar } from '../components/navigation/Sidebar';
import { TopHeader } from '../components/navigation/TopHeader';
import { documentService } from '../services';

const QUICK_ROUTES = [
  { label: 'Dashboard', path: '/workspace/dashboard' },
  { label: 'Document Search', path: '/workspace/search' },
  { label: 'Repository & Folders', path: '/workspace/repository' },
  { label: 'Upload Wizard', path: '/workspace/upload' },
  { label: '7-Level Storage Map', path: '/physical/storage-map' },
  { label: 'Auditor Retrieval Pick Lists', path: '/physical/retrieval-lists' },
  { label: 'Re-label Tasks', path: '/physical/relabel-tasks' },
  { label: 'Review & Retention + Destruction', path: '/workflow/review-retention' },
  { label: 'My 9-Bucket Tasks', path: '/workflow/tasks' },
  { label: 'Hash-Chained Audit Trail', path: '/governance/audit-trail' }
];

export const MainLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [cmdDocs, setCmdDocs] = useState([]);
  const [scanMode, setScanMode] = useState(() => localStorage.getItem('docushield_scan_mode') === 'true');
  const [quickScanInput, setQuickScanInput] = useState('');

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!cmdOpen) return;
    const t = setTimeout(async () => {
      try {
        const res = await documentService.getDocuments({ search: cmdQuery.trim(), limit: 6 });
        if (res.success && Array.isArray(res.data)) setCmdDocs(res.data);
      } catch {
        // ignore
      }
    }, 180);
    return () => clearTimeout(t);
  }, [cmdOpen, cmdQuery]);

  const toggleScanMode = () => {
    setScanMode((prev) => {
      const next = !prev;
      localStorage.setItem('docushield_scan_mode', String(next));
      return next;
    });
  };

  const handleQuickScanSubmit = (e) => {
    e.preventDefault();
    if (!quickScanInput.trim()) return;
    navigate(`/workspace/search?q=${encodeURIComponent(quickScanInput.trim())}`);
    setQuickScanInput('');
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors duration-200 print:h-auto print:w-full print:overflow-visible print:bg-white print:block">
      {/* Sidebar - Strictly hidden in print/PDF */}
      <div className="print:hidden shrink-0 transition-all duration-300 ease-spring">
        <Sidebar />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden print:h-auto print:w-full print:overflow-visible print:block">
        {/* Top Header - Strictly hidden in print/PDF */}
        <div className="print:hidden shrink-0">
          <TopHeader
            onOpenCommandPalette={() => setCmdOpen(true)}
            scanMode={scanMode}
            onToggleScanMode={toggleScanMode}
          />
          {scanMode && (
            <form
              onSubmit={handleQuickScanSubmit}
              className="px-4 md:px-6 py-2 bg-orange-600 text-white flex items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-2 font-bold shrink-0">
                <span>WAREHOUSE SCAN MODE ACTIVE</span>
              </div>
              <input
                type="text"
                autoFocus
                value={quickScanInput}
                onChange={(e) => setQuickScanInput(e.target.value)}
                placeholder="Scan QR / Barcode (Document # or Shelf Set Code) & press Enter..."
                className="flex-1 max-w-xl px-3 py-1 rounded-lg bg-white text-slate-900 font-mono text-xs outline-none"
              />
              <button type="button" onClick={toggleScanMode} className="text-orange-100 hover:text-white underline cursor-pointer">
                Exit Scan Mode
              </button>
            </form>
          )}
        </div>

        {/* Scrollable Workspace */}
        <main className="flex-1 overflow-y-auto p-6 bg-slate-50 dark:bg-slate-950 transition-colors duration-200 print:p-0 print:m-0 print:overflow-visible print:bg-white print:h-auto print:block">
          <div
            key={location.pathname}
            className="max-w-7xl mx-auto print:max-w-none print:w-full"
          >
            <Outlet />
          </div>
        </main>
      </div>

      {/* Global Ctrl+K Command Palette */}
      {cmdOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-start justify-center pt-20 p-4"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
              <Search className="w-4 h-4 text-orange-600" />
              <input
                type="text"
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Jump to document #, position code, or workspace module... (Esc to close)"
                className="flex-1 bg-transparent outline-none text-sm text-slate-800 dark:text-slate-100"
              />
              <button type="button" onClick={() => setCmdOpen(false)} className="text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto p-3 space-y-3">
              {cmdDocs.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase text-slate-400 px-2">Matching Documents</div>
                  {cmdDocs.map((d) => (
                    <button
                      key={d._id}
                      type="button"
                      onClick={() => {
                        setCmdOpen(false);
                        navigate(`/documents/${d._id}`);
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-orange-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <FileText className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                        <span className="font-mono font-bold text-orange-700 dark:text-orange-400">{d.documentNumber}</span>
                        <span className="truncate text-slate-700 dark:text-slate-200">{d.title}</span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-400 shrink-0">{d.positionCode || d.storageLocation?.code || ''}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-1">
                <div className="text-[10px] font-bold uppercase text-slate-400 px-2">Quick Navigation</div>
                {QUICK_ROUTES.filter((r) => !cmdQuery || r.label.toLowerCase().includes(cmdQuery.toLowerCase())).map((r) => (
                  <button
                    key={r.path}
                    type="button"
                    onClick={() => {
                      setCmdOpen(false);
                      navigate(r.path);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5 text-slate-400" />
                    <span>{r.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
