import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Database,
  Building,
  FolderKanban,
  Users,
  Plus,
  ShieldCheck,
  Search as SearchIcon,
  X,
  RotateCw,
  Box,
  Layers,
  Calendar,
  Lock,
  UserCheck,
  Sparkles,
  Package,
  Building2,
  Trash2,
  Edit2,
  FlaskConical,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { masterDataService } from '../../services';
import { toast } from '../../context/ToastContext';

const ALL_SEVEN_ROLES = [
  'Admin',
  'QA Manager',
  'Document Controller',
  'Archivist / Doer',
  'Verifier',
  'Custodian',
  'User / Viewer',
  'QA',
  'Department Head'
];

export const MasterData = () => {
  const [activeTab, setActiveTab] = useState('departments');
  const [data, setData] = useState({
    departments: [],
    documentTypes: [],
    locations: [],
    users: [],
    classificationRules: [],
    batchCategories: [],
    products: [],
    buildingRooms: []
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');

  // Department Modal
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [deptHead, setDeptHead] = useState('');
  const [deptDefaultCustodian, setDeptDefaultCustodian] = useState('');
  const [deptReason, setDeptReason] = useState('Initial master department configuration');

  // Document Type Modal
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [typeName, setTypeName] = useState('');
  const [typeCode, setTypeCode] = useState('');
  const [typePrefix, setTypePrefix] = useState('');
  const [retention, setRetention] = useState(5);
  const [reviewInterval, setReviewInterval] = useState(12);

  // Storage Location Modal
  const [showLocModal, setShowLocModal] = useState(false);
  const [locBuilding, setLocBuilding] = useState('Plant-2');
  const [locArea, setLocArea] = useState('Archive Room 1');
  const [locRoom, setLocRoom] = useState('301');
  const [locRack, setLocRack] = useState('A1');
  const [locShelf, setLocShelf] = useState('S1');
  const [locBin, setLocBin] = useState('B');
  const [locCapacity, setLocCapacity] = useState(25);
  const [locDept, setLocDept] = useState('Quality Assurance');

  // User Modal
  const [showUserModal, setShowUserModal] = useState(false);
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userPassword, setUserPassword] = useState('DocuShield@2026');
  const [userRole, setUserRole] = useState('User / Viewer');
  const [userDepartment, setUserDepartment] = useState('Quality Assurance');
  const [userEmployeeId, setUserEmployeeId] = useState('');
  const [userDesignation, setUserDesignation] = useState('');
  const [userPhone, setUserPhone] = useState('');

  // Classification Rule Modal & Live Tester (PDF Slide 14)
  const [showRuleModal, setShowRuleModal] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [ruleForm, setRuleForm] = useState({
    ruleName: '',
    prefix: '',
    priority: 10,
    keywords: '',
    documentType: 'Batch Manufacturing Record (BMR)',
    categoryLabel: '',
    folderPattern: 'BMR / {product} / {year}',
    defaultDepartment: 'Production',
    suggestedTags: '',
    reason: 'Added auto-classification rule'
  });
  const [sampleText, setSampleText] = useState('Batch Manufacturing Record – Paracetamol 500mg Tablets – 26A003');
  const [testResult, setTestResult] = useState(null);
  const [testingRule, setTestingRule] = useState(false);

  // Batch Category Modal
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [catForm, setCatForm] = useState({
    name: '',
    code: '',
    detectionKeywords: '',
    isPermanentDefault: false,
    description: '',
    reason: 'Batch category master update'
  });

  // Product Modal
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    code: '',
    dosageForm: 'Tablets',
    department: 'Production',
    description: '',
    reason: 'Product master update'
  });

  // Building & Room Modal
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [roomForm, setRoomForm] = useState({
    building: 'Plant-2',
    room: '',
    roomCode: '',
    areaType: 'Archive Room',
    isRestricted: false,
    restrictedRoles: ['Admin', 'QA Manager', 'Document Controller'],
    allowedDepartments: [],
    description: '',
    reason: 'Facility room configuration update'
  });

  const fetchData = async (showToast = false) => {
    try {
      if (showToast) setRefreshing(true);
      else setLoading(true);

      const res = await masterDataService.getMasterData();
      if (res.success && res.data) {
        setData(res.data);
        if (showToast) toast.success('Master data refreshed with latest records');
      }
    } catch (err) {
      console.error('Error fetching master data:', err);
      toast.error('Failed to load master data registry');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Live Rule Tester Handler
  const handleRunRuleTest = async (ruleObj = null) => {
    try {
      setTestingRule(true);
      const targetRule = ruleObj || {
        prefix: ruleForm.prefix || 'BMR',
        keywords: ruleForm.keywords || 'batch manufacturing record, BMR',
        folderPattern: ruleForm.folderPattern || 'BMR / {product} / {year}',
        documentType: ruleForm.documentType || 'Batch Manufacturing Record (BMR)',
        defaultDepartment: ruleForm.defaultDepartment || 'Production'
      };
      const res = await masterDataService.testClassificationRule(targetRule, sampleText);
      if (res.success) setTestResult(res.data);
    } catch (err) {
      toast.error('Rule test failed');
    } finally {
      setTestingRule(false);
    }
  };

  // Department Create/Update
  const handleSaveDept = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: deptName.trim(),
        code: deptCode.trim().toUpperCase(),
        description: deptDesc.trim(),
        headName: deptHead.trim(),
        defaultCustodian: deptDefaultCustodian || null,
        reason: deptReason.trim() || 'Master department change'
      };
      const res = editingDept
        ? await masterDataService.updateDepartment(editingDept._id, payload)
        : await masterDataService.createDepartment(payload);
      if (res.success) {
        toast.success(`Department ${deptCode} ${editingDept ? 'updated' : 'created'} successfully`);
        setShowDeptModal(false);
        setEditingDept(null);
        setDeptName('');
        setDeptCode('');
        setDeptDesc('');
        setDeptHead('');
        setDeptDefaultCustodian('');
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save department');
    }
  };

  // Document Type Creation
  const handleCreateType = async (e) => {
    e.preventDefault();
    try {
      const res = await masterDataService.createDocumentType({
        name: typeName.trim(),
        code: typeCode.trim().toUpperCase(),
        prefix: typePrefix.trim().toUpperCase(),
        retentionYears: Number(retention) || 5,
        reviewIntervalMonths: Number(reviewInterval) || 12
      });
      if (res.success) {
        toast.success(`Document Type ${typeCode} created successfully`);
        setShowTypeModal(false);
        setTypeName('');
        setTypeCode('');
        setTypePrefix('');
        setRetention(5);
        setReviewInterval(12);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create document type');
    }
  };

  // Storage Location Creation
  const handleCreateLocation = async (e) => {
    e.preventDefault();
    try {
      const res = await masterDataService.createStorageLocation({
        building: locBuilding.trim(),
        area: locArea.trim(),
        room: locRoom.trim(),
        rack: locRack.trim(),
        shelf: locShelf.trim(),
        bin: locBin.trim(),
        capacity: Number(locCapacity) || 50,
        department: locDept
      });
      if (res.success) {
        toast.success('Storage coordinate created successfully');
        setShowLocModal(false);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create storage coordinate');
    }
  };

  // User Creation
  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      const res = await masterDataService.createUser({
        name: userName.trim(),
        email: userEmail.trim().toLowerCase(),
        password: userPassword,
        role: userRole,
        department: userDepartment,
        employeeId: userEmployeeId.trim().toUpperCase(),
        designation: userDesignation.trim(),
        phone: userPhone.trim()
      });
      if (res.success) {
        toast.success(`User ${userName} added to GxP directory`);
        setShowUserModal(false);
        setUserName('');
        setUserEmail('');
        setUserPassword('DocuShield@2026');
        setUserEmployeeId('');
        setUserDesignation('');
        setUserPhone('');
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create user');
    }
  };

  // Classification Rule Save
  const handleSaveRule = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...ruleForm,
        priority: Number(ruleForm.priority) || 10
      };
      const res = editingRule
        ? await masterDataService.updateClassificationRule(editingRule._id, payload)
        : await masterDataService.createClassificationRule(payload);
      if (res.success) {
        toast.success(`Classification rule ${editingRule ? 'updated' : 'created'}`);
        setShowRuleModal(false);
        setEditingRule(null);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save classification rule');
    }
  };

  const handleDeleteRule = async (rule) => {
    const reason = window.prompt(`Enter reason for removing classification rule "${rule.ruleName}":`);
    if (!reason || !reason.trim()) return;
    try {
      const res = await masterDataService.deleteClassificationRule(rule._id, reason.trim());
      if (res.success) {
        toast.success('Classification rule removed');
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete rule');
    }
  };

  // Batch Category Save
  const handleSaveCategory = async (e) => {
    e.preventDefault();
    try {
      const res = editingCategory
        ? await masterDataService.updateBatchCategory(editingCategory._id, catForm)
        : await masterDataService.createBatchCategory(catForm);
      if (res.success) {
        toast.success(`Batch category ${catForm.name} ${editingCategory ? 'updated' : 'created'}`);
        setShowCategoryModal(false);
        setEditingCategory(null);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save batch category');
    }
  };

  // Product Save
  const handleSaveProduct = async (e) => {
    e.preventDefault();
    try {
      const res = editingProduct
        ? await masterDataService.updateProduct(editingProduct._id, prodForm)
        : await masterDataService.createProduct(prodForm);
      if (res.success) {
        toast.success(`Product ${prodForm.name} ${editingProduct ? 'updated' : 'created'}`);
        setShowProductModal(false);
        setEditingProduct(null);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save product');
    }
  };

  // Building/Room Save
  const handleSaveRoom = async (e) => {
    e.preventDefault();
    try {
      const res = editingRoom
        ? await masterDataService.updateBuildingRoom(editingRoom._id, roomForm)
        : await masterDataService.createBuildingRoom(roomForm);
      if (res.success) {
        toast.success(`Room ${roomForm.room} ${editingRoom ? 'updated' : 'created'}`);
        setShowRoomModal(false);
        setEditingRoom(null);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save room');
    }
  };

  // Filtered Datasets
  const q = searchFilter.toLowerCase().trim();
  const filteredDepartments = useMemo(() => (data.departments || []).filter((d) =>
    !q || d.name?.toLowerCase().includes(q) || d.code?.toLowerCase().includes(q) || d.headName?.toLowerCase().includes(q)
  ), [data.departments, q]);

  const filteredDocumentTypes = useMemo(() => (data.documentTypes || []).filter((t) =>
    !q || t.name?.toLowerCase().includes(q) || t.code?.toLowerCase().includes(q) || t.prefix?.toLowerCase().includes(q)
  ), [data.documentTypes, q]);

  const filteredRules = useMemo(() => (data.classificationRules || []).filter((r) =>
    !q || r.ruleName?.toLowerCase().includes(q) || r.prefix?.toLowerCase().includes(q) || r.folderPattern?.toLowerCase().includes(q)
  ), [data.classificationRules, q]);

  const filteredCategories = useMemo(() => (data.batchCategories || []).filter((c) =>
    !q || c.name?.toLowerCase().includes(q) || c.code?.toLowerCase().includes(q)
  ), [data.batchCategories, q]);

  const filteredProducts = useMemo(() => (data.products || []).filter((p) =>
    !q || p.name?.toLowerCase().includes(q) || p.code?.toLowerCase().includes(q) || p.dosageForm?.toLowerCase().includes(q)
  ), [data.products, q]);

  const filteredRooms = useMemo(() => (data.buildingRooms || []).filter((r) =>
    !q || r.building?.toLowerCase().includes(q) || r.room?.toLowerCase().includes(q) || r.roomCode?.toLowerCase().includes(q)
  ), [data.buildingRooms, q]);

  const filteredLocations = useMemo(() => (data.locations || []).filter((l) =>
    !q || l.code?.toLowerCase().includes(q) || l.building?.toLowerCase().includes(q) || l.area?.toLowerCase().includes(q)
  ), [data.locations, q]);

  const filteredUsers = useMemo(() => (data.users || []).filter((u) =>
    !q || u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q) || u.employeeId?.toLowerCase().includes(q) || u.role?.toLowerCase().includes(q)
  ), [data.users, q]);

  const formatRoleLabel = (role) => (['Employee', 'Viewer'].includes(role) ? 'User / Viewer' : role);

  const getRoleBadge = (role) => {
    switch (role) {
      case 'Admin':
        return 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-800';
      case 'QA':
      case 'QA Manager':
        return 'bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-800';
      case 'Document Controller':
        return 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      case 'Archivist / Doer':
        return 'bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800';
      case 'Verifier':
        return 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
      case 'Custodian':
        return 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'Department Head':
        return 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    }
  };

  const tabs = [
    { id: 'departments', label: 'Departments', count: data.departments?.length || 0, icon: Building },
    { id: 'documentTypes', label: 'Document Types', count: data.documentTypes?.length || 0, icon: FolderKanban },
    { id: 'classificationRules', label: 'Classification Rules', count: data.classificationRules?.length || 0, icon: Sparkles },
    { id: 'batchCategories', label: 'Batch Categories', count: data.batchCategories?.length || 0, icon: Layers },
    { id: 'products', label: 'Products', count: data.products?.length || 0, icon: Package },
    { id: 'buildingRooms', label: 'Buildings & Rooms', count: data.buildingRooms?.length || 0, icon: Building2 },
    { id: 'locations', label: 'Storage Coordinates', count: data.locations?.length || 0, icon: Box },
    { id: 'users', label: 'Personnel & Roles', count: data.users?.length || 0, icon: Users }
  ];

  const openAddForActiveTab = () => {
    if (activeTab === 'departments') {
      setEditingDept(null);
      setDeptName('');
      setDeptCode('');
      setDeptDesc('');
      setDeptHead('');
      setDeptDefaultCustodian('');
      setDeptReason('Initial master department registration');
      setShowDeptModal(true);
    } else if (activeTab === 'documentTypes') {
      setShowTypeModal(true);
    } else if (activeTab === 'classificationRules') {
      setEditingRule(null);
      setRuleForm({
        ruleName: '',
        prefix: '',
        priority: 10,
        keywords: '',
        documentType: 'Batch Manufacturing Record (BMR)',
        categoryLabel: '',
        folderPattern: 'BMR / {product} / {year}',
        defaultDepartment: 'Production',
        suggestedTags: '',
        reason: 'Created classification rule'
      });
      setShowRuleModal(true);
    } else if (activeTab === 'batchCategories') {
      setEditingCategory(null);
      setCatForm({ name: '', code: '', detectionKeywords: '', isPermanentDefault: false, description: '', reason: 'Created batch category' });
      setShowCategoryModal(true);
    } else if (activeTab === 'products') {
      setEditingProduct(null);
      setProdForm({ name: '', code: '', dosageForm: 'Tablets', department: 'Production', description: '', reason: 'Created product master' });
      setShowProductModal(true);
    } else if (activeTab === 'buildingRooms') {
      setEditingRoom(null);
      setRoomForm({
        building: 'Plant-2',
        room: '',
        roomCode: '',
        areaType: 'Archive Room',
        isRestricted: false,
        restrictedRoles: ['Admin', 'QA Manager', 'Document Controller'],
        allowedDepartments: [],
        description: '',
        reason: 'Registered facility building/room'
      });
      setShowRoomModal(true);
    } else if (activeTab === 'locations') {
      setShowLocModal(true);
    } else if (activeTab === 'users') {
      setShowUserModal(true);
    }
  };

  return (
    <>
      <div className="space-y-6 animate-fade-in">
        {/* Executive Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              Master Data & Administration
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure buildings, classification rules, batch categories, products, departments & 7 GxP roles. Every change requires a reason.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fetchData(true)}
              disabled={refreshing || loading}
              title="Refresh Master Data"
              className="p-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl transition cursor-pointer disabled:opacity-50"
            >
              <RotateCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-orange-600' : ''}`} />
            </button>
            <button
              type="button"
              onClick={openAddForActiveTab}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-orange-600 hover:bg-orange-700 active:bg-orange-800 text-white text-xs font-semibold rounded-xl shadow-xs transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Record</span>
            </button>
          </div>
        </div>

        {/* Tab Navigation & Live Filter Bar */}
        <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0 text-xs font-semibold">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSearchFilter('');
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition cursor-pointer shrink-0 ${
                    isSelected
                      ? 'bg-orange-600 text-white shadow-xs font-bold'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    isSelected ? 'bg-orange-700 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}>
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative flex items-center min-w-[200px] lg:max-w-xs">
            <SearchIcon className="w-3.5 h-3.5 absolute left-3 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder={`Filter ${activeTab}...`}
              className="w-full pl-8 pr-8 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-600 dark:text-white"
            />
            {searchFilter && (
              <button onClick={() => setSearchFilter('')} className="absolute right-2.5 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Main Content */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          {loading ? (
            <div className="p-16 text-center text-slate-400 space-y-3">
              <div className="w-8 h-8 border-3 border-orange-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Loading master governance records...</p>
            </div>
          ) : (
            <>
              {/* TAB: DEPARTMENTS */}
              {activeTab === 'departments' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        <th className="py-3 px-4">Dept Code</th>
                        <th className="py-3 px-4">Department Name</th>
                        <th className="py-3 px-4">Department Head</th>
                        <th className="py-3 px-4">Default Custodian</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredDepartments.map((d) => (
                        <tr key={d._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                          <td className="py-3 px-4 font-mono font-bold text-orange-700 dark:text-orange-400 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-orange-50 dark:bg-orange-950/50 border border-orange-200 dark:border-orange-800">
                              {d.code}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                            <div>{d.name}</div>
                            <div className="text-[11px] font-normal text-slate-400">{d.description || 'Core Regulatory Department'}</div>
                          </td>
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{d.headName || 'Assigned Lead'}</td>
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                            {d.defaultCustodian?.name ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold">
                                {d.defaultCustodian.name}
                              </span>
                            ) : (
                              <span className="text-slate-400">Not assigned</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => {
                                setEditingDept(d);
                                setDeptName(d.name);
                                setDeptCode(d.code);
                                setDeptDesc(d.description || '');
                                setDeptHead(d.headName || '');
                                setDeptDefaultCustodian(d.defaultCustodian?._id || '');
                                setDeptReason('');
                                setShowDeptModal(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-slate-800 transition cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* TAB: DOCUMENT TYPES */}
              {activeTab === 'documentTypes' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        <th className="py-3 px-4">Code</th>
                        <th className="py-3 px-4">Prefix</th>
                        <th className="py-3 px-4">Classification Name</th>
                        <th className="py-3 px-4">Retention Period</th>
                        <th className="py-3 px-4 text-right">Physical Tracking</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredDocumentTypes.map((t) => (
                        <tr key={t._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                          <td className="py-3 px-4 font-mono font-bold text-orange-700 dark:text-orange-400">{t.code}</td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-800 dark:text-slate-200">{t.prefix}-</td>
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">{t.name}</td>
                          <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-slate-400" />
                              {t.retentionYears || 5} Years
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-orange-50 dark:bg-orange-950/50 text-orange-800 dark:text-orange-300 border border-orange-200 dark:border-orange-800 px-2 py-0.5 rounded-full">
                              <ShieldCheck className="w-3 h-3 text-orange-600" /> Enforced
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* TAB: CLASSIFICATION RULES + LIVE SAMPLE TESTER (PDF Slide 14) */}
              {activeTab === 'classificationRules' && (
                <div className="space-y-4 p-4">
                  {/* Live Sample Text Tester */}
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <FlaskConical className="w-4 h-4 text-orange-600" />
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          Test Classification Rule on Sample Text (Tokens: {'{product}'}, {'{year}'}, {'{dept}'})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRunRuleTest()}
                        disabled={testingRule}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-orange-600 text-white text-xs font-semibold hover:opacity-90 transition cursor-pointer"
                      >
                        {testingRule ? 'Testing...' : 'Run Rule Test'}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
                      <input
                        type="text"
                        value={ruleForm.prefix}
                        onChange={(e) => setRuleForm({ ...ruleForm, prefix: e.target.value.toUpperCase() })}
                        placeholder="Prefix (e.g. BMR)"
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 dark:text-white font-mono"
                      />
                      <input
                        type="text"
                        value={ruleForm.keywords}
                        onChange={(e) => setRuleForm({ ...ruleForm, keywords: e.target.value })}
                        placeholder="Keywords (e.g. batch manufacturing record, BMR)"
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 dark:text-white"
                      />
                      <input
                        type="text"
                        value={ruleForm.folderPattern}
                        onChange={(e) => setRuleForm({ ...ruleForm, folderPattern: e.target.value })}
                        placeholder="Pattern: BMR / {product} / {year}"
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 dark:text-white font-mono"
                      />
                    </div>
                    <input
                      type="text"
                      value={sampleText}
                      onChange={(e) => setSampleText(e.target.value)}
                      placeholder='Sample text e.g. "Batch Manufacturing Record – Paracetamol 500mg Tablets – 26A003"'
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 dark:text-white text-xs"
                    />
                    {testResult && (
                      <div className={`p-2.5 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
                        testResult.matched
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                          : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                      }`}>
                        <div className="flex items-center gap-2 font-semibold">
                          {testResult.matched ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                          <span>
                            {testResult.matched ? 'Match' : 'No match (would route to Unclassified – Needs Review)'} →{' '}
                            <span className="font-mono">{testResult.resolvedFolder}</span>
                          </span>
                        </div>
                        {testResult.autoTags?.length > 0 && (
                          <span className="text-[11px] font-mono">AI tags: {testResult.autoTags.join(' ')}</span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Rules Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                          <th className="py-3 px-3">Priority</th>
                          <th className="py-3 px-3">Rule Name</th>
                          <th className="py-3 px-3">Prefix</th>
                          <th className="py-3 px-3">Keywords</th>
                          <th className="py-3 px-3">Target Folder Pattern</th>
                          <th className="py-3 px-3">Default Dept</th>
                          <th className="py-3 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredRules.map((r) => (
                          <tr key={r._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                            <td className="py-3 px-3 font-mono font-bold text-slate-600 dark:text-slate-300">{r.priority}</td>
                            <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">{r.ruleName}</td>
                            <td className="py-3 px-3 font-mono text-orange-700 dark:text-orange-400">{r.prefix || '-'}</td>
                            <td className="py-3 px-3 text-slate-600 dark:text-slate-400 max-w-xs truncate">
                              {(r.keywords || []).join(', ')}
                            </td>
                            <td className="py-3 px-3 font-mono text-slate-800 dark:text-slate-200">{r.folderPattern}</td>
                            <td className="py-3 px-3 text-slate-700 dark:text-slate-300">{r.defaultDepartment}</td>
                            <td className="py-3 px-3 text-right space-x-1 whitespace-nowrap">
                              <button
                                onClick={() => {
                                  setEditingRule(r);
                                  setRuleForm({
                                    ruleName: r.ruleName,
                                    prefix: r.prefix || '',
                                    priority: r.priority || 10,
                                    keywords: (r.keywords || []).join(', '),
                                    documentType: r.documentType,
                                    categoryLabel: r.categoryLabel || '',
                                    folderPattern: r.folderPattern,
                                    defaultDepartment: r.defaultDepartment || '',
                                    suggestedTags: (r.suggestedTags || []).join(', '),
                                    reason: ''
                                  });
                                  setShowRuleModal(true);
                                }}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteRule(r)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB: BATCH CATEGORIES */}
              {activeTab === 'batchCategories' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                        <th className="py-3 px-4">Code</th>
                        <th className="py-3 px-4">Category Name</th>
                        <th className="py-3 px-4">Auto-Detection Keywords</th>
                        <th className="py-3 px-4">Default Retention</th>
                        <th className="py-3 px-4 text-right">Edit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredCategories.map((c) => (
                        <tr key={c._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-4 font-mono font-bold text-orange-700 dark:text-orange-400">{c.code}</td>
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                            <div>{c.name}</div>
                            <div className="text-[11px] font-normal text-slate-400">{c.description}</div>
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{(c.detectionKeywords || []).join(', ')}</td>
                          <td className="py-3 px-4">
                            {c.isPermanentDefault ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                Retain Permanently
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                Timed Retention Matrix
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => {
                                setEditingCategory(c);
                                setCatForm({
                                  name: c.name,
                                  code: c.code,
                                  detectionKeywords: (c.detectionKeywords || []).join(', '),
                                  isPermanentDefault: Boolean(c.isPermanentDefault),
                                  description: c.description || '',
                                  reason: ''
                                });
                                setShowCategoryModal(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-orange-600 cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* TAB: PRODUCTS */}
              {activeTab === 'products' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                        <th className="py-3 px-4">Product Code</th>
                        <th className="py-3 px-4">Product Name</th>
                        <th className="py-3 px-4">Dosage Form</th>
                        <th className="py-3 px-4">Department</th>
                        <th className="py-3 px-4 text-right">Edit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredProducts.map((p) => (
                        <tr key={p._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-4 font-mono font-bold text-orange-700 dark:text-orange-400">{p.code}</td>
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{p.name}</td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{p.dosageForm}</td>
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{p.department}</td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => {
                                setEditingProduct(p);
                                setProdForm({
                                  name: p.name,
                                  code: p.code,
                                  dosageForm: p.dosageForm || 'Tablets',
                                  department: p.department || 'Production',
                                  description: p.description || '',
                                  reason: ''
                                });
                                setShowProductModal(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-orange-600 cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* TAB: BUILDINGS & ROOMS */}
              {activeTab === 'buildingRooms' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                        <th className="py-3 px-4">Room Code</th>
                        <th className="py-3 px-4">Building › Room</th>
                        <th className="py-3 px-4">Area Type</th>
                        <th className="py-3 px-4">Access Restriction</th>
                        <th className="py-3 px-4 text-right">Edit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredRooms.map((r) => (
                        <tr key={r._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-4 font-mono font-bold text-orange-700 dark:text-orange-400">{r.roomCode}</td>
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                            {r.building} › {r.room}
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{r.areaType}</td>
                          <td className="py-3 px-4">
                            {r.isRestricted ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                <Lock className="w-3 h-3" /> Restricted ({(r.restrictedRoles || []).join(', ')})
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                                Standard Department Access
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => {
                                setEditingRoom(r);
                                setRoomForm({
                                  building: r.building,
                                  room: r.room,
                                  roomCode: r.roomCode,
                                  areaType: r.areaType || 'Archive Room',
                                  isRestricted: Boolean(r.isRestricted),
                                  restrictedRoles: r.restrictedRoles || [],
                                  allowedDepartments: r.allowedDepartments || [],
                                  description: r.description || '',
                                  reason: ''
                                });
                                setShowRoomModal(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-orange-600 cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* TAB: STORAGE COORDINATES */}
              {activeTab === 'locations' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        <th className="py-3 px-4">Coordinate Code</th>
                        <th className="py-3 px-4">Facility Building</th>
                        <th className="py-3 px-4">Vault Area / Room</th>
                        <th className="py-3 px-4">Physical Coordinates</th>
                        <th className="py-3 px-4 text-right">Capacity & Utilization</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredLocations.map((l) => {
                        const occupancy = l.currentOccupancy || 0;
                        const capacity = l.capacity || 50;
                        const percent = Math.min(100, Math.round((occupancy / capacity) * 100));
                        return (
                          <tr key={l._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                            <td className="py-3 px-4 font-mono font-bold text-orange-700 dark:text-orange-400 whitespace-nowrap">{l.code}</td>
                            <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">{l.building}</td>
                            <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{l.area} (Room {l.room})</td>
                            <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">
                              RK-{l.rack} / SH-{l.shelf} / BIN-{l.bin}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <div className="w-16 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                  <div className={`h-full rounded-full ${percent >= 80 ? 'bg-rose-500' : 'bg-orange-500'}`} style={{ width: `${percent}%` }}></div>
                                </div>
                                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{occupancy}/{capacity}</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* TAB: USERS DIRECTORY */}
              {activeTab === 'users' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        <th className="py-3 px-4">Employee ID</th>
                        <th className="py-3 px-4">Authorized Personnel</th>
                        <th className="py-3 px-4">Corporate Email</th>
                        <th className="py-3 px-4">GxP Role</th>
                        <th className="py-3 px-4">Department</th>
                        <th className="py-3 px-4 text-right">Designation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredUsers.map((u) => (
                        <tr key={u._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                          <td className="py-3 px-4 font-mono font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">{u.employeeId}</td>
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">{u.name}</td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{u.email}</td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getRoleBadge(u.role)}`}>
                              {formatRoleLabel(u.role)}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{u.department}</td>
                          <td className="py-3 px-4 text-right text-slate-600 dark:text-slate-400">{u.designation || 'Staff'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* MODAL: ADD / EDIT DEPARTMENT */}
      {showDeptModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 space-y-4 shadow-2xl animate-fade-in my-auto max-h-[calc(100vh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Building className="w-4 h-4 text-orange-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingDept ? 'Edit Functional Department' : 'Add Functional Department'}
                </h3>
              </div>
              <button onClick={() => setShowDeptModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveDept} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Department Name *</label>
                <input type="text" required value={deptName} onChange={(e) => setDeptName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Department Code *</label>
                <input type="text" required value={deptCode} onChange={(e) => setDeptCode(e.target.value.toUpperCase())} className="w-full px-3 py-2 font-mono uppercase border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Department Head</label>
                <input type="text" value={deptHead} onChange={(e) => setDeptHead(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Default Custodian</label>
                <select value={deptDefaultCustodian} onChange={(e) => setDeptDefaultCustodian(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white">
                  <option value="">-- Optional Default Custodian --</option>
                  {(data.users || []).map((u) => (
                    <option key={u._id} value={u._id}>{u.name} ({u.role})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Description</label>
                <textarea rows="2" value={deptDesc} onChange={(e) => setDeptDesc(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Reason for Change *</label>
                <input type="text" required value={deptReason} onChange={(e) => setDeptReason(e.target.value)} placeholder="Mandatory EU Annex 11 audit reason" className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowDeptModal(false)} className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300 font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-xl cursor-pointer">Save Department</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL: ADD DOCUMENT TYPE */}
      {showTypeModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 space-y-4 shadow-2xl animate-fade-in my-auto max-h-[calc(100vh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <FolderKanban className="w-4 h-4 text-orange-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Add Document Type & Prefix</h3>
              </div>
              <button onClick={() => setShowTypeModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleCreateType} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Type Name *</label>
                <input type="text" required value={typeName} onChange={(e) => setTypeName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Code *</label>
                  <input type="text" required value={typeCode} onChange={(e) => setTypeCode(e.target.value.toUpperCase())} className="w-full px-3 py-2 font-mono uppercase border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Prefix *</label>
                  <input type="text" required value={typePrefix} onChange={(e) => setTypePrefix(e.target.value.toUpperCase())} className="w-full px-3 py-2 font-mono uppercase border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Retention (Years)</label>
                  <input type="number" min="1" max="50" value={retention} onChange={(e) => setRetention(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Review Interval (Months)</label>
                  <input type="number" min="1" max="60" value={reviewInterval} onChange={(e) => setReviewInterval(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowTypeModal(false)} className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300 font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-xl cursor-pointer">Save Document Type</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL: ADD / EDIT CLASSIFICATION RULE */}
      {showRuleModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-6 space-y-4 shadow-2xl animate-fade-in my-auto max-h-[calc(100vh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-orange-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingRule ? 'Edit Classification Rule' : 'Add Auto-Classification Rule'}
                </h3>
              </div>
              <button onClick={() => setShowRuleModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveRule} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Rule Name *</label>
                  <input type="text" required value={ruleForm.ruleName} onChange={(e) => setRuleForm({ ...ruleForm, ruleName: e.target.value })} placeholder="e.g. QA SOP" className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Priority (Lower = First)</label>
                  <input type="number" min="1" value={ruleForm.priority} onChange={(e) => setRuleForm({ ...ruleForm, priority: e.target.value })} className="w-full px-3 py-2 font-mono border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Doc No. Prefix</label>
                  <input type="text" value={ruleForm.prefix} onChange={(e) => setRuleForm({ ...ruleForm, prefix: e.target.value.toUpperCase() })} placeholder="e.g. SOP/QA/" className="w-full px-3 py-2 font-mono uppercase border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Document Type *</label>
                  <input type="text" required value={ruleForm.documentType} onChange={(e) => setRuleForm({ ...ruleForm, documentType: e.target.value })} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Keywords (comma-separated)</label>
                <input type="text" value={ruleForm.keywords} onChange={(e) => setRuleForm({ ...ruleForm, keywords: e.target.value })} placeholder="batch manufacturing record, BMR" className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Target Folder Pattern *</label>
                  <input type="text" required value={ruleForm.folderPattern} onChange={(e) => setRuleForm({ ...ruleForm, folderPattern: e.target.value })} placeholder="BMR / {product} / {year}" className="w-full px-3 py-2 font-mono border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Default Department</label>
                  <input type="text" value={ruleForm.defaultDepartment} onChange={(e) => setRuleForm({ ...ruleForm, defaultDepartment: e.target.value })} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Reason for Change *</label>
                <input type="text" required value={ruleForm.reason} onChange={(e) => setRuleForm({ ...ruleForm, reason: e.target.value })} placeholder="State QA justification" className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowRuleModal(false)} className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300 font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-xl cursor-pointer">Save Rule</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL: ADD / EDIT BATCH CATEGORY */}
      {showCategoryModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 space-y-4 shadow-2xl animate-fade-in my-auto max-h-[calc(100vh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingCategory ? 'Edit Batch Category' : 'Add Batch Category'}
              </h3>
              <button onClick={() => setShowCategoryModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveCategory} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Name *</label>
                  <input type="text" required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Code *</label>
                  <input type="text" required value={catForm.code} onChange={(e) => setCatForm({ ...catForm, code: e.target.value.toUpperCase() })} className="w-full px-3 py-2 font-mono uppercase border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Header Detection Keywords</label>
                <input type="text" value={catForm.detectionKeywords} onChange={(e) => setCatForm({ ...catForm, detectionKeywords: e.target.value })} placeholder="Validation Batch, PV Batch" className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={catForm.isPermanentDefault} onChange={(e) => setCatForm({ ...catForm, isPermanentDefault: e.target.checked })} className="rounded text-orange-600" />
                <span className="font-semibold text-slate-700 dark:text-slate-300">Retain permanently by default (no destruction date)</span>
              </label>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Reason for Change *</label>
                <input type="text" required value={catForm.reason} onChange={(e) => setCatForm({ ...catForm, reason: e.target.value })} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowCategoryModal(false)} className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-xl font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-xl cursor-pointer">Save Category</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL: ADD / EDIT PRODUCT */}
      {showProductModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 space-y-4 shadow-2xl animate-fade-in my-auto max-h-[calc(100vh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingProduct ? 'Edit Product Master' : 'Add Product Master'}
              </h3>
              <button onClick={() => setShowProductModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveProduct} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Product Name *</label>
                <input type="text" required value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} placeholder="e.g. Paracetamol 500mg Tablets" className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Product Code *</label>
                  <input type="text" required value={prodForm.code} onChange={(e) => setProdForm({ ...prodForm, code: e.target.value.toUpperCase() })} placeholder="PCM500" className="w-full px-3 py-2 font-mono uppercase border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Dosage Form</label>
                  <input type="text" value={prodForm.dosageForm} onChange={(e) => setProdForm({ ...prodForm, dosageForm: e.target.value })} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Reason for Change *</label>
                <input type="text" required value={prodForm.reason} onChange={(e) => setProdForm({ ...prodForm, reason: e.target.value })} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowProductModal(false)} className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-xl font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-xl cursor-pointer">Save Product</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL: ADD / EDIT BUILDING & ROOM */}
      {showRoomModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 space-y-4 shadow-2xl animate-fade-in my-auto max-h-[calc(100vh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingRoom ? 'Edit Building / Room' : 'Add Building / Room'}
              </h3>
              <button onClick={() => setShowRoomModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveRoom} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Building *</label>
                  <input type="text" required value={roomForm.building} onChange={(e) => setRoomForm({ ...roomForm, building: e.target.value })} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Room Code *</label>
                  <input type="text" required value={roomForm.roomCode} onChange={(e) => setRoomForm({ ...roomForm, roomCode: e.target.value.toUpperCase() })} placeholder="PLT2-AR2" className="w-full px-3 py-2 font-mono uppercase border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Room Name *</label>
                <input type="text" required value={roomForm.room} onChange={(e) => setRoomForm({ ...roomForm, room: e.target.value })} placeholder="Archive Room 1" className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={roomForm.isRestricted} onChange={(e) => setRoomForm({ ...roomForm, isRestricted: e.target.checked })} className="rounded text-orange-600" />
                <span className="font-semibold text-slate-700 dark:text-slate-300">Restricted Access Vault Room (limit to authorized roles)</span>
              </label>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Reason for Change *</label>
                <input type="text" required value={roomForm.reason} onChange={(e) => setRoomForm({ ...roomForm, reason: e.target.value })} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowRoomModal(false)} className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-xl font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-xl cursor-pointer">Save Room</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL: ADD STORAGE LOCATION */}
      {showLocModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 space-y-4 shadow-2xl animate-fade-in my-auto max-h-[calc(100vh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Box className="w-4 h-4 text-orange-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Register Vault Storage Coordinate</h3>
              </div>
              <button onClick={() => setShowLocModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleCreateLocation} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Building *</label>
                  <input type="text" required value={locBuilding} onChange={(e) => setLocBuilding(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Vault Area *</label>
                  <input type="text" required value={locArea} onChange={(e) => setLocArea(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block font-semibold mb-1">Room *</label>
                  <input type="text" required value={locRoom} onChange={(e) => setLocRoom(e.target.value)} className="w-full px-2 py-1.5 font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Rack *</label>
                  <input type="text" required value={locRack} onChange={(e) => setLocRack(e.target.value)} className="w-full px-2 py-1.5 font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Section *</label>
                  <input type="text" required value={locShelf} onChange={(e) => setLocShelf(e.target.value)} className="w-full px-2 py-1.5 font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Set *</label>
                  <input type="text" required value={locBin} onChange={(e) => setLocBin(e.target.value)} className="w-full px-2 py-1.5 font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Set Capacity</label>
                  <input type="number" min="1" max="500" value={locCapacity} onChange={(e) => setLocCapacity(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Department</label>
                  <select value={locDept} onChange={(e) => setLocDept(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white">
                    {(data.departments || []).map((d) => <option key={d._id} value={d.name}>{d.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowLocModal(false)} className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-xl font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-xl cursor-pointer">Register Coordinate</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL: ADD GXP USER (ALL 7 STANDARD ROLES) */}
      {showUserModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-6 space-y-4 shadow-2xl animate-fade-in my-auto max-h-[calc(100vh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-orange-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Add Authorized Personnel</h3>
              </div>
              <button onClick={() => setShowUserModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleCreateUser} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Full Name *</label>
                  <input type="text" required value={userName} onChange={(e) => setUserName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Corporate Email *</label>
                  <input type="email" required value={userEmail} onChange={(e) => setUserEmail(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Employee ID *</label>
                  <input type="text" required value={userEmployeeId} onChange={(e) => setUserEmployeeId(e.target.value.toUpperCase())} className="w-full px-3 py-2 font-mono uppercase border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Temporary Password *</label>
                  <input type="password" required value={userPassword} onChange={(e) => setUserPassword(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">GxP System Role *</label>
                  <select value={userRole} onChange={(e) => setUserRole(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white">
                    {ALL_SEVEN_ROLES.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Department *</label>
                  <select value={userDepartment} onChange={(e) => setUserDepartment(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white">
                    {(data.departments || []).map((d) => <option key={d._id} value={d.name}>{d.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Designation</label>
                  <input type="text" value={userDesignation} onChange={(e) => setUserDesignation(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Contact Phone</label>
                  <input type="text" value={userPhone} onChange={(e) => setUserPhone(e.target.value)} className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 dark:text-white" />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowUserModal(false)} className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-xl font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-xl cursor-pointer">Create Personnel</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};
