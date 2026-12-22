import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Filter,
  FileText,
  Eye,
  QrCode,
  Download,
  Printer,
  ChevronLeft,
  ChevronRight,
  MapPin,
  CheckCircle2,
  Clock,
  ArrowUpDown,
  Plus,
  LayoutList,
  Table as TableIcon,
  User,
  Calendar,
  Box,
  FileCheck2,
  Tag,
  X,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  Folder,
  FolderOpen,
  ChevronDown,
  MessageSquare,
  ArrowRightLeft,
  Trash2
} from 'lucide-react';
import { documentService } from '../../services';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../context/ToastContext';

export const Repository = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canPurgeSamples = ['Admin', 'QA Manager', 'QA', 'Document Controller'].includes(user?.role);

  const [documents, setDocuments] = useState([]);
  const [totalDocs, setTotalDocs] = useState(0);
  const [loading, setLoading] = useState(true);

  // View Mode: 'list' (Professional List View) | 'table' (Data Table)
  const [viewMode, setViewMode] = useState(() => {
    return localStorage.getItem('vidyagxp_repo_view_mode') || 'list';
  });

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [department, setDepartment] = useState('');
  const [documentType, setDocumentType] = useState('');
  const [physicalStatus, setPhysicalStatus] = useState('');
  const [batchCategory, setBatchCategory] = useState('');
  const [selectedFolder, setSelectedFolder] = useState('');
  const [selectedFolderKey, setSelectedFolderKey] = useState('');
  const [expandedFolders, setExpandedFolders] = useState({});
  const [folderTree, setFolderTree] = useState([]);
  const [treeTotalDocs, setTreeTotalDocs] = useState(0);
  const [unclassifiedCount, setUnclassifiedCount] = useState(0);
  const [showFolderSidebar, setShowFolderSidebar] = useState(true);
  const [selectedDocIds, setSelectedDocIds] = useState([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');

  // QR Modal
  const [selectedQrDoc, setSelectedQrDoc] = useState(null);
  const [purgeModalOpen, setPurgeModalOpen] = useState(false);
  const [purgeLoading, setPurgeLoading] = useState(false);

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      const res = await documentService.getDocuments({
        search,
        status,
        department,
        documentType,
        physicalStatus,
        batchCategory,
        folder: selectedFolder,
        page,
        limit,
        sortBy,
        sortOrder
      });

      if (res.success && res.data) {
        setDocuments(res.data);
        if (res.meta) {
          setTotalDocs(res.meta.total || 0);
          setTotalPages(res.meta.totalPages || 1);
        }
      }
    } catch (err) {
      console.error('Failed to load documents', err);
      toast.error('Failed to load repository documents from database.');
    } finally {
      setLoading(false);
    }
  };

  const fetchFolderTree = async () => {
    try {
      const res = await documentService.getFolderTree();
      if (res.success && res.data) {
        const treeArr = Array.isArray(res.data) ? res.data : (res.data.tree || []);
        setFolderTree(treeArr);
        setTreeTotalDocs(
          typeof res.data.totalDocuments === 'number'
            ? res.data.totalDocuments
            : treeArr.reduce((acc, n) => acc + (n.count || 0), 0)
        );
        const uncls = treeArr.find((n) => (n.name || n.folder) === 'Unclassified – Needs Review');
        setUnclassifiedCount(uncls ? uncls.count : (res.data.unclassifiedCount || 0));
        // Auto-expand top-level parent folders cleanly on initial load if none toggled yet
        setExpandedFolders((prev) => {
          if (Object.keys(prev).length > 0) return prev;
          const initial = {};
          treeArr.forEach((n) => {
            if (n.children?.length > 0) {
              initial[n.fullPath || n.name] = true;
            }
          });
          return initial;
        });
      }
    } catch (err) {
      console.error('Folder tree load error', err);
    }
  };

  const handlePurgeSamples = async (mode) => {
    try {
      setPurgeLoading(true);
      const res = await documentService.purgeSampleDocuments(mode);
      if (res.success) {
        toast.success(res.message || 'Cleanup complete');
        setPurgeModalOpen(false);
        setSelectedDocIds([]);
        fetchDocuments();
        fetchFolderTree();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to clean sample documents');
    } finally {
      setPurgeLoading(false);
    }
  };

  useEffect(() => {
    fetchFolderTree();
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [page, limit, status, department, documentType, physicalStatus, batchCategory, selectedFolder, sortBy, sortOrder]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchDocuments();
  };

  const clearAllFilters = () => {
    setSearch('');
    setStatus('');
    setDepartment('');
    setDocumentType('');
    setPhysicalStatus('');
    setBatchCategory('');
    setSelectedFolder('');
    setSelectedFolderKey('');
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
    toast.info('All repository filters cleared.');
  };

  const toggleExpandFolder = (nodeKey) => {
    setExpandedFolders((prev) => ({ ...prev, [nodeKey]: !prev[nodeKey] }));
  };

  const expandAllFolders = () => {
    const allOpen = {};
    const walk = (nodes) => {
      (nodes || []).forEach((n) => {
        const k = n.fullPath || n.folder || n.name;
        allOpen[k] = true;
        if (n.children?.length) walk(n.children);
      });
    };
    walk(folderTree);
    setExpandedFolders(allOpen);
  };

  const collapseAllFolders = () => {
    setExpandedFolders({});
  };

  const handleSelectTreeNode = (node) => {
    const nodeKey = node.fullPath || node.folder || node.name;
    setSelectedFolderKey(nodeKey);
    setSelectedFolder(node.fullPath || node.folder || node.name);
    setPage(1);
    if ((node.children?.length || 0) > 0 && !expandedFolders[nodeKey]) {
      setExpandedFolders((prev) => ({ ...prev, [nodeKey]: true }));
    }
  };

  const renderTreeNode = (node, depth = 0) => {
    const nodeKey = node.fullPath || node.folder || node.name;
    const nodeLabel = node.name || node.folder;
    const hasChildren = (node.children?.length || 0) > 0;
    const isExpanded = Boolean(expandedFolders[nodeKey]);
    const isSelected = selectedFolderKey === nodeKey;

    return (
      <div key={nodeKey} className="space-y-0.5">
        <div
          className={`group flex items-center justify-between gap-1 px-1.5 py-1.5 rounded-lg text-xs transition-all duration-200 cursor-pointer ${
            isSelected
              ? 'bg-emerald-50/95 dark:bg-orange-950/50 text-emerald-900 dark:text-orange-300 font-bold border border-emerald-200/90 dark:border-orange-800 shadow-sm'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 hover:translate-x-0.5 font-medium border border-transparent'
          }`}
        >
          <div className="flex items-center gap-1 min-w-0 flex-1">
            {hasChildren ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleExpandFolder(nodeKey);
                }}
                title={isExpanded ? 'Shrink folder' : 'Expand folder'}
                className="p-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0 transition"
              >
                {isExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>
            ) : (
              <span className="w-4 shrink-0" />
            )}

            <button
              type="button"
              onClick={() => handleSelectTreeNode(node)}
              className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
              title={`${node.fullPath || nodeLabel} (${node.count})`}
            >
              {hasChildren ? (
                isExpanded ? (
                  <FolderOpen className="w-3.5 h-3.5 text-slate-600 dark:text-orange-400 shrink-0" />
                ) : (
                  <Folder className="w-3.5 h-3.5 text-slate-600 dark:text-orange-400 shrink-0" />
                )
              ) : (
                <FileText className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
              )}
              <span className="truncate">{nodeLabel}</span>
            </button>
          </div>

          <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 pr-1 shrink-0">
            {node.count}
          </span>
        </div>

        {isExpanded && hasChildren && (
          <div className="ml-3.5 pl-1.5 border-l border-slate-200/80 dark:border-slate-700/70 space-y-0.5 animate-fade-in">
            {node.children.map((child) => renderTreeNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const toggleSelectDoc = (docId) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleExportSelectedCsv = () => {
    const chosen = documents.filter((d) => selectedDocIds.includes(d._id));
    if (!chosen.length) return;
    const headers = ['DocumentNumber', 'Title', 'Type', 'Department', 'BatchCategory', 'Status', 'PhysicalStatus', 'PositionCode', 'Custodian'];
    const rows = chosen.map((d) => [
      d.documentNumber,
      `"${(d.title || '').replace(/"/g, '""')}"`,
      `"${(d.documentType || '').replace(/"/g, '""')}"`,
      `"${(d.department || '').replace(/"/g, '""')}"`,
      d.batchCategory || 'Commercial',
      d.status,
      d.physicalStatus,
      d.positionCode || d.storageLocation?.code || '',
      `"${(d.currentCustodian?.name || '').replace(/"/g, '""')}"`
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `docshield-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${chosen.length} selected records to CSV.`);
  };

  const handlePrintSelectedLabels = () => {
    const chosen = documents.filter((d) => selectedDocIds.includes(d._id));
    if (!chosen.length) return;
    const win = window.open('', '_blank', 'width=850,height=700');
    if (!win) return;
    const cards = chosen
      .map(
        (d) => `<div style="border:1px solid #cbd5e1;border-radius:10px;padding:12px;page-break-inside:avoid;">
          <div style="font-size:10px;font-weight:700;color:#ea580c;text-transform:uppercase;">DocuShield Controlled Physical Label</div>
          <div style="font-size:15px;font-weight:800;font-family:monospace;margin:4px 0;">${d.documentNumber}</div>
          <div style="font-size:11px;color:#334155;margin-bottom:6px;">${d.title}</div>
          <div style="font-size:11px;font-family:monospace;background:#f8fafc;padding:6px;border-radius:6px;">
            LOC: <strong>${d.positionCode || d.storageLocation?.code || 'Central'}</strong> • Dept: ${d.department}
          </div>
        </div>`
      )
      .join('');
    win.document.write(`<html><head><title>Batch Labels</title></head><body style="font-family:sans-serif;padding:16px;"><div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px;">${cards}</div><script>window.print();</script></body></html>`);
    win.document.close();
  };

  const handleToggleViewMode = (mode) => {
    setViewMode(mode);
    localStorage.setItem('vidyagxp_repo_view_mode', mode);
  };

  const getStatusBadge = (st, item = null) => {
    const isLapsed = item && ((item.reviewDate && new Date(item.reviewDate) < new Date()) || (item.expiryDate && new Date(item.expiryDate) < new Date()));
    if (st === 'Expired' || isLapsed) {
      return 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-300 dark:border-rose-800 font-bold';
    }
    switch (st) {
      case 'Effective':
        return 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800';
      case 'Expired':
        return 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-300 dark:border-rose-800 font-bold';
      case 'Draft':
        return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700';
      case 'In Review':
        return 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-400 border-sky-200 dark:border-sky-800';
      case 'Pending Approval':
        return 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800';
      case 'Superseded':
        return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700';
      case 'Archived':
        return 'bg-slate-200 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 border-slate-400 dark:border-slate-600';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    }
  };

  const getPhysicalStatusBadge = (pst) => {
    switch (pst) {
      case 'Stored':
        return 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-400 border-orange-200 dark:border-orange-800';
      case 'Checked Out':
        return 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700';
      case 'In Transit':
        return 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-400 border-sky-200 dark:border-sky-800';
      case 'Missing':
        return 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-300 dark:border-rose-800';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700';
    }
  };

  const hasActiveFilters = Boolean(search || status || department || documentType || physicalStatus || batchCategory || selectedFolder);

  return (
    <div className="space-y-5 page-transition-enter">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              GxP Document Repository
            </h1>
            <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 border border-orange-200 dark:border-orange-800 shadow-sm">
              {totalDocs} Records
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Browse auto-classified folders &amp; click any document to inspect full dossier
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowFolderSidebar(!showFolderSidebar)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 hover:shadow-md transition-all duration-200 shadow-sm cursor-pointer"
          >
            <Folder className="w-3.5 h-3.5 text-orange-600" />
            <span>{showFolderSidebar ? 'Hide Folders' : 'Folder Tree'}</span>
          </button>

          {/* View Mode Toggle Button Group */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <button
              type="button"
              onClick={() => handleToggleViewMode('list')}
              title="Professional List View"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <LayoutList className="w-4 h-4" />
              <span>List View</span>
            </button>
            <button
              type="button"
              onClick={() => handleToggleViewMode('table')}
              title="Compact Table View"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <TableIcon className="w-4 h-4" />
              <span>Table View</span>
            </button>
          </div>

          <button
            onClick={() => navigate('/workspace/upload')}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-xl shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Ingest Document</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border-[1.5px] border-slate-300/95 dark:border-slate-600/80 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.10),0_2px_6px_-1px_rgba(15,23,42,0.06)] dark:shadow-[0_8px_24px_-6px_rgba(0,0,0,0.55)] hover:shadow-[0_10px_28px_-6px_rgba(15,23,42,0.14)] transition-all duration-300 space-y-3">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row items-center gap-2">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by Doc #, Title, Product, or Batch..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-600"
            />
            {search && (
              <button
                type="button"
                onClick={() => { setSearch(''); fetchDocuments(); }}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold rounded-xl shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer shrink-0"
          >
            Search
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-900/50 transition-all duration-200 cursor-pointer shrink-0 flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          )}
        </form>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div>
            <label className="block text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 mb-1">Status</label>
            <select
              value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="">All Statuses</option>
              <option value="Effective">Effective</option>
              <option value="Expired">Expired</option>
              <option value="Draft">Draft</option>
              <option value="In Review">In Review</option>
              <option value="Pending Approval">Pending Approval</option>
              <option value="Archived">Archived</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 mb-1">Department</label>
            <select
              value={department}
              onChange={(e) => { setDepartment(e.target.value); setPage(1); }}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="">All Departments</option>
              <option value="Quality Assurance">Quality Assurance</option>
              <option value="Quality Control">Quality Control</option>
              <option value="Production">Production</option>
              <option value="Regulatory Affairs">Regulatory Affairs</option>
              <option value="Warehouse">Warehouse</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 mb-1">Document Type</label>
            <select
              value={documentType}
              onChange={(e) => { setDocumentType(e.target.value); setPage(1); }}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="">All Types</option>
              <option value="Standard Operating Procedure (SOP)">SOP</option>
              <option value="Batch Manufacturing Record (BMR)">BMR</option>
              <option value="Batch Packaging Record (BPR)">BPR</option>
              <option value="Validation Protocol / Report">Validation</option>
              <option value="Specification (SPEC)">Specification</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 mb-1">Physical Status</label>
            <select
              value={physicalStatus}
              onChange={(e) => { setPhysicalStatus(e.target.value); setPage(1); }}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="">All Physical States</option>
              <option value="Stored">Stored in Vault</option>
              <option value="Checked Out">Checked Out</option>
              <option value="In Transit">In Transit</option>
              <option value="Missing">Missing</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 mb-1">Sort Order</label>
            <select
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [sb, so] = e.target.value.split(':');
                setSortBy(sb);
                setSortOrder(so);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="createdAt:desc">Newest First</option>
              <option value="createdAt:asc">Oldest First</option>
              <option value="documentNumber:asc">Doc # (A-Z)</option>
              <option value="title:asc">Title (A-Z)</option>
              <option value="version:desc">Highest Version</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Content Layout: Optional Folder Tree + Documents */}
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {showFolderSidebar && (
          <aside className="w-full lg:w-72 shrink-0 bg-white dark:bg-slate-900 rounded-2xl border-[1.5px] border-slate-300/95 dark:border-slate-600/80 p-3.5 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.10),0_2px_6px_-1px_rgba(15,23,42,0.06)] dark:shadow-[0_8px_24px_-6px_rgba(0,0,0,0.55)] hover:shadow-[0_10px_28px_-6px_rgba(15,23,42,0.14)] transition-all duration-300 space-y-2 animate-fade-in">
            {/* Root All Documents Row + Expand/Shrink All Controls */}
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => { setSelectedFolder(''); setSelectedFolderKey(''); setPage(1); }}
                className={`flex items-center justify-between flex-1 px-2 py-1.5 rounded-lg text-xs transition cursor-pointer ${
                  !selectedFolder
                    ? 'bg-emerald-50/90 dark:bg-orange-950/50 text-emerald-950 dark:text-orange-300 font-bold'
                    : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Box className="w-3.5 h-3.5 text-slate-700 dark:text-orange-400" />
                  <span>All documents</span>
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{treeTotalDocs}</span>
              </button>

              {folderTree.length > 0 && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={expandAllFolders}
                    title="Expand all folders"
                    className="text-[10px] font-semibold px-1.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-orange-600 cursor-pointer"
                  >
                    Expand
                  </button>
                  <button
                    type="button"
                    onClick={collapseAllFolders}
                    title="Shrink all folders"
                    className="text-[10px] font-semibold px-1.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-orange-600 cursor-pointer"
                  >
                    Shrink
                  </button>
                </div>
              )}
            </div>

            {unclassifiedCount > 0 && (
              <button
                type="button"
                onClick={() => { setSelectedFolder('Unclassified – Needs Review'); setSelectedFolderKey('Unclassified – Needs Review'); setPage(1); }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  selectedFolder === 'Unclassified – Needs Review'
                    ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-400 text-amber-900 dark:text-amber-300'
                    : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300'
                }`}
              >
                <span className="truncate">Unclassified – Needs Review</span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-200/70 dark:bg-amber-900">{unclassifiedCount}</span>
              </button>
            )}

            <div className="space-y-0.5 max-h-[540px] overflow-y-auto pr-1">
              {folderTree.length === 0 ? (
                <p className="text-[11px] text-slate-400 py-4 text-center">No uploaded documents yet.</p>
              ) : (
                folderTree
                  .filter((n) => (n.name || n.folder) !== 'Unclassified – Needs Review')
                  .map((node) => renderTreeNode(node, 0))
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Batch Category</label>
              <select
                value={batchCategory}
                onChange={(e) => { setBatchCategory(e.target.value); setPage(1); }}
                className="w-full px-2 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="">All Categories</option>
                <option value="Commercial">Commercial</option>
                <option value="Validation">Validation</option>
                <option value="Exhibit">Exhibit</option>
                <option value="Stability">Stability</option>
                <option value="Clinical">Clinical</option>
                <option value="R&D">R&amp;D</option>
              </select>
            </div>
          </aside>
        )}

        <div className="flex-1 min-w-0 w-full">
      {/* Main Content: LIST VIEW OR TABLE VIEW */}
      {loading ? (
        <div className="space-y-3 animate-fade-in">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-slate-900 rounded-2xl border-[1.5px] border-slate-300/95 dark:border-slate-600/80 p-5 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.10)] space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="h-6 w-32 rounded-lg skeleton-shimmer" />
                  <div className="h-5 w-12 rounded-md skeleton-shimmer" />
                  <div className="h-5 w-24 rounded-md skeleton-shimmer" />
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-5 w-16 rounded-full skeleton-shimmer" />
                  <div className="h-5 w-16 rounded-full skeleton-shimmer" />
                </div>
              </div>
              <div className="h-5 w-3/4 rounded-lg skeleton-shimmer" />
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="h-4 w-1/2 rounded skeleton-shimmer" />
                <div className="h-7 w-28 rounded-lg skeleton-shimmer" />
              </div>
            </div>
          ))}
        </div>
      ) : documents.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border-[1.5px] border-slate-300/95 dark:border-slate-600/80 p-12 text-center text-slate-400 space-y-3 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.10),0_2px_6px_-1px_rgba(15,23,42,0.06)] animate-fade-in">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mx-auto shadow-sm">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No matching documents found</h3>
            <p className="text-xs text-slate-500 mt-1">Try adjusting your search criteria, filters, or ingest a new document.</p>
          </div>
          {hasActiveFilters && (
            <button
              onClick={clearAllFilters}
              className="px-4 py-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-lg shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer"
            >
              Reset All Filters
            </button>
          )}
        </div>
      ) : viewMode === 'list' ? (
        /* ========================================================
           EXECUTIVE PROFESSIONAL LIST VIEW
           ======================================================== */
        <div className="space-y-4">
          {documents.map((doc, idx) => (
            <div
              key={doc._id}
              role="button"
              tabIndex={0}
              onClick={() => navigate(`/documents/${doc._id}`)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate(`/documents/${doc._id}`);
                }
              }}
              style={{ animationDelay: `${Math.min(idx * 45, 270)}ms` }}
              className="group pro-card cursor-pointer bg-white dark:bg-slate-900 rounded-2xl border-[1.5px] border-slate-300/95 dark:border-slate-600/85 p-4 md:p-5 shadow-[0_6px_22px_-5px_rgba(15,23,42,0.12),0_2px_8px_-2px_rgba(15,23,42,0.06)] dark:shadow-[0_8px_24px_-6px_rgba(0,0,0,0.55)] hover:border-orange-400 dark:hover:border-orange-500/75 hover:shadow-[0_14px_34px_-8px_rgba(234,88,12,0.18),0_6px_16px_-4px_rgba(15,23,42,0.12)] transition-all duration-300 flex flex-col justify-between gap-3.5 animate-fade-in"
            >
              {/* Row 1: Identification & Status Badges */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div onClick={(e) => e.stopPropagation()} className="flex items-center">
                    <input
                      type="checkbox"
                      checked={selectedDocIds.includes(doc._id)}
                      onChange={() => toggleSelectDoc(doc._id)}
                      className="w-3.5 h-3.5 rounded border-slate-300 text-orange-600 focus:ring-orange-500 cursor-pointer"
                      title="Select for Bulk Actions"
                    />
                  </div>
                  {/* Document Number */}
                  <span className="font-mono font-bold text-xs md:text-sm px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-400 border border-orange-200 dark:border-orange-800/80 shadow-sm group-hover:bg-orange-100/80 dark:group-hover:bg-orange-900/50 transition-colors">
                    {doc.documentNumber}
                  </span>
                  {doc.positionCode && (
                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-900 dark:bg-slate-800 text-white shadow-sm">
                      {doc.positionCode}
                    </span>
                  )}

                  {/* Version Pill */}
                  <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    v{doc.version || '1.0'}
                  </span>

                  {/* Document Type Badge */}
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 truncate max-w-[200px]">
                    {doc.documentType}
                  </span>

                  {/* Department */}
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    • {doc.department}
                  </span>
                </div>

                {/* Status Badges */}
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shadow-sm ${getStatusBadge(doc.status, doc)}`}>
                    {doc.status === 'Expired' || ((doc.reviewDate && new Date(doc.reviewDate) < new Date()) || (doc.expiryDate && new Date(doc.expiryDate) < new Date())) ? 'Expired' : doc.status}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shadow-sm ${getPhysicalStatusBadge(doc.physicalStatus)}`}>
                    {doc.physicalStatus}
                  </span>
                </div>
              </div>

              {/* Row 2: Document Title & Clinical Metadata */}
              <div>
                <h3 className="text-sm md:text-base font-bold text-slate-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 group-hover:translate-x-0.5 transition-all duration-200 leading-snug">
                  {doc.title}
                </h3>
                {(doc.product || doc.batchNumber || doc.description) && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                    {doc.product && <span className="font-semibold text-slate-700 dark:text-slate-300">Product: {doc.product} • </span>}
                    {doc.batchNumber && <span className="font-mono text-slate-700 dark:text-slate-300">Batch: {doc.batchNumber} • </span>}
                    {doc.description}
                  </p>
                )}
              </div>

              {/* Row 3: Physical Custody, Storage, Dates & Actions */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                {/* Metadata Chips */}
                <div className="flex flex-wrap items-center gap-3 text-slate-600 dark:text-slate-400 text-[11px]">
                  {/* Storage Location */}
                  <div className="flex items-center gap-1.5 font-mono" title="Physical Storage Location">
                    <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {doc.storageLocation?.code || 'Central Vault'}
                    </span>
                    {doc.boxNumber && <span className="text-slate-400">• Box {doc.boxNumber}</span>}
                  </div>

                  {/* Assigned Custodian */}
                  <div className="flex items-center gap-1.5" title="Designated Record Custodian">
                    <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Custodian: <strong className="text-slate-700 dark:text-slate-300">{doc.currentCustodian?.name || 'Unassigned'}</strong></span>
                  </div>

                  {/* Date */}
                  <div className="flex items-center gap-1.5" title="Effective / Record Date">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{doc.effectiveDate ? new Date(doc.effectiveDate).toLocaleDateString() : new Date(doc.createdAt).toLocaleDateString()}</span>
                  </div>

                  {/* Digital PDF Indicator */}
                  {doc.fileUrl && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                      <FileCheck2 className="w-3 h-3" />
                      PDF Verified
                    </span>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => setSelectedQrDoc(doc)}
                    className="p-1.5 text-slate-600 dark:text-slate-400 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow transition-all duration-200 cursor-pointer flex items-center gap-1 text-xs font-semibold"
                    title="View & Print QR Code"
                  >
                    <QrCode className="w-3.5 h-3.5 text-orange-600" />
                    <span className="hidden sm:inline">QR Label</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate(`/documents/${doc._id}`)}
                    className="px-3 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer"
                  >
                    <span>Open Dossier</span>
                    <Eye className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* ========================================================
           COMPACT DATA TABLE VIEW
           ======================================================== */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border-[1.5px] border-slate-300/95 dark:border-slate-600/80 shadow-[0_6px_22px_-5px_rgba(15,23,42,0.12),0_2px_8px_-2px_rgba(15,23,42,0.06)] dark:shadow-[0_8px_24px_-6px_rgba(0,0,0,0.55)] hover:shadow-[0_12px_30px_-6px_rgba(15,23,42,0.16)] transition-all duration-300 overflow-hidden animate-fade-in">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-3 w-8">
                    <input
                      type="checkbox"
                      checked={documents.length > 0 && selectedDocIds.length === documents.length}
                      onChange={() =>
                        setSelectedDocIds(
                          selectedDocIds.length === documents.length ? [] : documents.map((d) => d._id)
                        )
                      }
                      className="w-3.5 h-3.5 rounded border-slate-300 text-orange-600 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-4">Doc #</th>
                  <th className="py-3 px-4">Title</th>
                  <th className="py-3 px-3">Rev</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Department</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Physical State</th>
                  <th className="py-3 px-3">Custodian</th>
                  <th className="py-3 px-3">Location</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {documents.map((doc) => (
                  <tr
                    key={doc._id}
                    onClick={() => navigate(`/documents/${doc._id}`)}
                    className="group cursor-pointer hover:bg-orange-50/40 dark:hover:bg-orange-950/20 transition-all duration-150"
                  >
                    <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedDocIds.includes(doc._id)}
                        onChange={() => toggleSelectDoc(doc._id)}
                        className="w-3.5 h-3.5 rounded border-slate-300 text-orange-600 cursor-pointer"
                      />
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-orange-700 dark:text-orange-400 whitespace-nowrap group-hover:underline">
                      {doc.documentNumber}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors truncate max-w-[220px]" title={doc.title}>
                      {doc.title}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-400">v{doc.version || '1.0'}</td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-400 truncate max-w-[140px]">{doc.documentType}</td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-400">{doc.department}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getStatusBadge(doc.status)}`}>
                        {doc.status}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getPhysicalStatusBadge(doc.physicalStatus)}`}>
                        {doc.physicalStatus}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-700 dark:text-slate-300 font-medium">
                      {doc.currentCustodian?.name || 'Unassigned'}
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                      {doc.storageLocation?.code || 'Central'}
                    </td>
                    <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedQrDoc(doc)}
                          className="p-1.5 text-slate-500 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-slate-800 rounded-lg transition-all duration-150 cursor-pointer"
                          title="View QR Label"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => navigate(`/documents/${doc._id}`)}
                          className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-orange-600 hover:text-white text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold shadow-sm hover:shadow transition-all duration-150 cursor-pointer"
                        >
                          Open
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Bar */}
      <div className="mt-4 bg-white dark:bg-slate-900 rounded-2xl border-[1.5px] border-slate-300/95 dark:border-slate-600/80 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.10),0_2px_6px_-1px_rgba(15,23,42,0.06)] dark:shadow-[0_8px_24px_-6px_rgba(0,0,0,0.55)] hover:shadow-[0_10px_28px_-6px_rgba(15,23,42,0.14)] transition-all duration-200">
        <div className="flex items-center gap-2">
          <span>Showing <strong className="text-slate-800 dark:text-slate-200">{documents.length}</strong> of <strong className="text-slate-800 dark:text-slate-200">{totalDocs}</strong> records</span>
          <span className="text-slate-300 dark:text-slate-700">|</span>
          <select
            value={limit}
            onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
            className="px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value={10}>10 per page</option>
            <option value={20}>20 per page</option>
            <option value={50}>50 per page</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition cursor-pointer flex items-center gap-1"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>
          <span className="font-mono px-2 py-1 font-semibold text-slate-800 dark:text-slate-200">
            Page {page} of {totalPages || 1}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
            className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition cursor-pointer flex items-center gap-1"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedDocIds.length > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-4 py-2.5 rounded-2xl shadow-2xl border border-slate-700 flex flex-wrap items-center gap-2.5 text-xs animate-slide-up">
          <span className="font-bold text-orange-400 px-2">{selectedDocIds.length} selected</span>
          <button
            type="button"
            onClick={handlePrintSelectedLabels}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center gap-1.5 cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5 text-orange-400" />
            <span>Labels</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(`/workspace/ai-assistant?docs=${selectedDocIds.join(',')}`)}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center gap-1.5 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
            <span>Multi-Doc Chat</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(`/physical/custody?docs=${selectedDocIds.join(',')}`)}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowRightLeft className="w-3.5 h-3.5 text-emerald-400" />
            <span>Bulk Handover</span>
          </button>
          <button
            type="button"
            onClick={handleExportSelectedCsv}
            className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedDocIds([])}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            title="Clear selection"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* QR Code Modal */}
      {selectedQrDoc && createPortal(
        <div className="fixed inset-0 z-[9999] modal-backdrop-blur flex items-center justify-center p-3 sm:p-4 overflow-y-auto" onClick={() => setSelectedQrDoc(null)}>
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-6 text-center space-y-4 shadow-2xl modal-content-pop my-auto max-h-[calc(100vh-2rem)] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-800 dark:text-white">Physical Binder Label QR</span>
              <button onClick={() => setSelectedQrDoc(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">✕</button>
            </div>
            {selectedQrDoc.qrCodeImage ? (
              <img src={selectedQrDoc.qrCodeImage} alt="QR Code" className="w-48 h-48 mx-auto border border-slate-200 dark:border-slate-700 p-2.5 rounded-2xl bg-white" />
            ) : (
              <div className="w-48 h-48 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto text-xs text-slate-400">QR code unavailable</div>
            )}
            <div className="text-left bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-1">
              <div><strong className="text-slate-700 dark:text-slate-300">Doc #:</strong> <span className="font-mono font-bold text-orange-600 dark:text-orange-400">{selectedQrDoc.documentNumber}</span></div>
              <div className="truncate"><strong className="text-slate-700 dark:text-slate-300">Title:</strong> {selectedQrDoc.title}</div>
              <div><strong className="text-slate-700 dark:text-slate-300">Location:</strong> <span className="font-mono">{selectedQrDoc.storageLocation?.code || 'Central Vault'}</span></div>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => {
                  window.print();
                }}
                className="flex-1 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print Binder Label
              </button>
              <button
                onClick={() => setSelectedQrDoc(null)}
                className="px-3.5 py-2 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Purge / Cleanup Sample Documents Modal */}
      {purgeModalOpen && createPortal(
        <div className="fixed inset-0 z-[9999] modal-backdrop-blur flex items-center justify-center p-4 overflow-y-auto" onClick={() => setPurgeModalOpen(false)}>
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-5 space-y-4 shadow-2xl modal-content-pop my-auto text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                <Trash2 className="w-4 h-4" /> Remove Sample / Orphaned Documents
              </h3>
              <button type="button" onClick={() => setPurgeModalOpen(false)} className="text-slate-400 cursor-pointer">✕</button>
            </div>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Choose whether to clean only documents whose PDF file is missing on disk, or reset all sample/uploaded document records so you can upload fresh PDFs cleanly (users, master data, rules & storage map remain intact).
            </p>
            <div className="space-y-2">
              <button
                type="button"
                disabled={purgeLoading}
                onClick={() => handlePurgeSamples('broken_or_sample')}
                className="w-full py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                Remove Only Missing / Sample PDF Records
              </button>
              <button
                type="button"
                disabled={purgeLoading}
                onClick={() => handlePurgeSamples('all')}
                className="w-full py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                Remove ALL Document Records (Clean Slate)
              </button>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPurgeModalOpen(false)}
                className="px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
