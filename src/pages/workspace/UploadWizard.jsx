import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UploadCloud,
  FileText,
  CheckCircle,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Building,
  Box,
  UserCheck,
  QrCode,
  Info,
  Check,
  Eye,
  EyeOff,
  Lock,
  FileCheck2
} from 'lucide-react';
import { documentService, storageService, masterDataService } from '../../services';
import { useAuth } from '../../context/AuthContext';
import { Button3D } from '../../components/common/Button3D';
import { toast } from '../../context/ToastContext';

export const UploadWizard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Wizard Step State
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Step 1: File
  const [selectedFile, setSelectedFile] = useState(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState(null);
  const [totalPages, setTotalPages] = useState(1);

  // Step 2: Only the 11 core GxP Header Fields
  const [metadata, setMetadata] = useState({
    documentNumber: '',
    title: '',
    version: '',
    department: '',
    product: '',
    batchNumber: '',
    effectiveDate: '',
    reviewDate: '',
    preparedBy: '',
    reviewedBy: '',
    approvedBy: '',
    documentType: ''
  });

  const [confidenceScores, setConfidenceScores] = useState({});
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [classification, setClassification] = useState(null);
  const [serverFile, setServerFile] = useState(null);
  const [storageSuggestions, setStorageSuggestions] = useState([]);
  const [ocrData, setOcrData] = useState({ ocrFullText: '', ocrPages: [] });
  const [validationInfo, setValidationInfo] = useState(null);
  const [masterDepartments, setMasterDepartments] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [editedFields, setEditedFields] = useState({});

  // Step 3: Storage & Custody
  const [storageRecommendation, setStorageRecommendation] = useState(null);
  const [storageLocations, setStorageLocations] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [selectedLocationId, setSelectedLocationId] = useState('');
  const [selectedCustodianId, setSelectedCustodianId] = useState('');
  const [physicalCopies, setPhysicalCopies] = useState(1);
  const [boxNumber, setBoxNumber] = useState('BX-01');
  const [fileNumber, setFileNumber] = useState('');
  const [custodyRemarks, setCustodyRemarks] = useState('');

  // Step 4: Final 21 CFR Part 11 electronic signature
  const [signatureMeaning, setSignatureMeaning] = useState('Author / Ingestion Attestation');
  const [signaturePassword, setSignaturePassword] = useState('');
  const [signatureReason, setSignatureReason] = useState('Initial registration and physical vault archival of GxP master record');
  const [showPassword, setShowPassword] = useState(false);
  const [signatureChecked, setSignatureChecked] = useState(false);
  const [completedDoc, setCompletedDoc] = useState(null);

  // Load storage locations & users
  useEffect(() => {
    const loadMasterData = async () => {
      try {
        const [locRes, userRes, masterRes] = await Promise.all([
          storageService.getLocations(),
          masterDataService.getUsers(),
          masterDataService.getMasterData().catch(() => ({ success: false }))
        ]);
        if (locRes.success) setStorageLocations(locRes.data || []);
        if (userRes.success) {
          setUsersList(userRes.data || []);
          if (user?._id) setSelectedCustodianId(user._id);
        }
        if (masterRes?.success && masterRes.data) {
          setMasterDepartments((masterRes.data.departments || []).map((d) => d.name).filter(Boolean));
        }
      } catch (err) {
        console.error('Failed to load master locations or users', err);
      }
    };
    loadMasterData();
  }, [user]);

  // Handle File Selection
  const handleFileDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer ? e.dataTransfer.files[0] : e.target.files[0];
    if (file) {
      const lowerName = file.name.toLowerCase();
      const allowedExt = ['.pdf', '.docx', '.doc', '.png', '.jpg', '.jpeg', '.tif', '.tiff'];
      if (!allowedExt.some((ext) => lowerName.endsWith(ext))) {
        setError('Supported formats: PDF, DOCX, PNG, JPG, or TIFF scan.');
        return;
      }
      if (file.size > 25 * 1024 * 1024) {
        setError('Document file size exceeds 25MB limit.');
        return;
      }
      setError('');
      setSelectedFile(file);
      setFilePreviewUrl(URL.createObjectURL(file));
      toast.info(`File loaded: ${file.name}`);
    }
  };

  // Step 1 -> Step 2: Trigger backend extraction
  const handleProceedToExtraction = async () => {
    if (!selectedFile) {
      const msg = 'Please select or drop a valid PDF document to proceed.';
      setError(msg);
      toast.warning(msg);
      return;
    }

    try {
      setLoading(true);
      setError('');
      toast.info('Extracting metadata and indexing document...');
      const res = await documentService.extractMetadata(selectedFile);

      if (res.success && res.data) {
        setServerFile(res.data.file);
        setConfidenceScores(res.data.confidenceScores || {});
        setDuplicateWarning(res.data.duplicateWarning || null);
        setClassification(res.data.classification || null);
        setValidationInfo(res.data.validation || null);
        setStorageRecommendation(res.data.storageRecommendation || null);
        setStorageSuggestions(res.data.storageSuggestions || []);
        setOcrData({
          ocrFullText: res.data.file?.ocrFullText || '',
          ocrPages: res.data.file?.ocrPages || []
        });
        setTotalPages(res.data.file.numPages || 1);

        // Prepopulate strictly from extracted raw values (no fake defaults)
        const ext = res.data.extracted || {};
        const cls = res.data.classification || {};
        const resolvedDocType =
          ext.documentType ||
          (cls.documentType && !cls.isUnclassified && cls.documentType !== 'Unclassified Document' ? cls.documentType : '') ||
          'GxP Document';
        const resolvedDept =
          ext.department ||
          (cls.department && !cls.isUnclassified ? cls.department : '') ||
          '';

        const nextMetadata = {
          documentNumber: ext.documentNumber || '',
          title: ext.title || '',
          version: ext.version || '',
          department: resolvedDept,
          product: ext.product || '',
          batchNumber: ext.batchNumber || '',
          effectiveDate: ext.effectiveDate || ext.manufacturingDate || '',
          reviewDate: ext.reviewDate || ext.expiryDate || '',
          preparedBy: ext.preparedBy || '',
          reviewedBy: ext.reviewedBy || '',
          approvedBy: ext.approvedBy || '',
          documentType: resolvedDocType
        };

        setMetadata(nextMetadata);
        setEditedFields({});
        // Flag any missing required fields immediately in red so user can review/fill them
        setFieldErrors(computeRequiredErrors(nextMetadata));

        if (res.data.storageRecommendation?.locationId) {
          setSelectedLocationId(res.data.storageRecommendation.locationId);
        }

        toast.success(`Document extracted & validated: ${selectedFile.name}`);
        setCurrentStep(2);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Metadata extraction failed.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const REQUIRED_FIELD_LABELS = {
    documentNumber: 'Document No. is required',
    version: 'Version is required',
    title: 'Title is required',
    department: 'Department is required'
  };

  const computeRequiredErrors = (data) => {
    const errs = {};
    Object.entries(REQUIRED_FIELD_LABELS).forEach(([key, message]) => {
      if (!String(data[key] ?? '').trim()) {
        errs[key] = message;
      }
    });
    return errs;
  };

  const handleFieldChange = (field, value) => {
    const updated = { ...metadata, [field]: value };
    setMetadata(updated);
    setEditedFields((prev) => ({ ...prev, [field]: true }));
    if (REQUIRED_FIELD_LABELS[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        if (!String(value ?? '').trim()) {
          next[field] = REQUIRED_FIELD_LABELS[field];
        } else {
          delete next[field];
        }
        return next;
      });
    }
  };

  const handleValidateStep2 = () => {
    const errs = computeRequiredErrors(metadata);
    setFieldErrors(errs);
    const missingNames = Object.keys(errs);
    if (missingNames.length > 0) {
      const msg = `Validation Error: Please complete required fields (${missingNames.length} missing).`;
      setError(msg);
      toast.error(msg);
      return;
    }
    setError('');
    setCurrentStep(3);
  };

  // Step 3: Apply Storage Recommendation
  const handleApplyRecommendation = () => {
    if (storageRecommendation?.locationId) {
      setSelectedLocationId(storageRecommendation.locationId);
    }
  };

  // Step 4: Submit Final Ingestion
  const handleFinalSubmit = async (e) => {
    if (e) e.preventDefault();

    if (!signaturePassword || !signaturePassword.trim()) {
      const msg = 'Security password is required for 21 CFR Part 11 electronic signature authentication.';
      setError(msg);
      toast.error(msg);
      return;
    }

    if (!signatureChecked) {
      const msg = 'You must confirm the 21 CFR Part 11 Electronic Signature legal declaration before submitting.';
      setError(msg);
      toast.error(msg);
      return;
    }

    try {
      setLoading(true);
      setError('');

      const payload = {
        documentNumber: metadata.documentNumber,
        title: metadata.title,
        version: metadata.version,
        documentType: metadata.documentType || classification?.documentType || 'GxP Document',
        department: metadata.department,
        product: metadata.product,
        batchNumber: metadata.batchNumber,
        effectiveDate: metadata.effectiveDate,
        reviewDate: metadata.reviewDate,
        preparedBy: metadata.preparedBy,
        reviewedBy: metadata.reviewedBy,
        approvedBy: metadata.approvedBy,
        currentCustodian: selectedCustodianId,
        storageLocation: selectedLocationId,
        boxNumber,
        fileNumber: fileNumber || `${metadata.documentNumber}-F1`,
        physicalCopiesCount: Number(physicalCopies) || 1,
        fileUrl: serverFile?.fileUrl || '',
        fileName: serverFile?.originalName || selectedFile?.name || '',
        fileSize: serverFile?.fileSize || selectedFile?.size || 0,
        fileMimeType: serverFile?.fileMimeType || 'application/pdf',
        fileHash: serverFile?.fileHash || '',
        ocrFullText: ocrData.ocrFullText,
        ocrPages: ocrData.ocrPages,
        tags: classification?.suggestedTags || [],
        folder: classification?.folder || 'General GxP Records',
        password: signaturePassword.trim(),
        signatureMeaning,
        reason: signatureReason.trim() || 'Initial GxP master registration & archival',
        extractedMetadata: {
          rawValues: metadata,
          confidenceScores
        }
      };

      const res = await documentService.createDocument(payload);
      if (res.success && res.data) {
        setCompletedDoc(res.data);
        toast.success(`Document ${res.data.documentNumber || metadata.documentNumber} electronically signed & archived!`);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to finalize document ingestion.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // Helper for honest live confidence badge reflecting actual current value + score
  const renderConfidenceBadge = (fieldName) => {
    const currentValue = String(metadata[fieldName] ?? '').trim();
    const isRequired = Boolean(REQUIRED_FIELD_LABELS[fieldName]);

    if (!currentValue) {
      return (
        <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold border ${isRequired ? 'bg-rose-50 text-rose-700 border-rose-300' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
          {isRequired ? 'Low (0%) • Required' : 'Low (0%)'}
        </span>
      );
    }

    if (editedFields[fieldName]) {
      return (
        <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          Verified (Manual)
        </span>
      );
    }

    const item = confidenceScores[fieldName];
    if (!item) return null;

    const pct = Math.round((Number(item.score) || 0) * 100);
    const level = item.level || (pct >= 85 ? 'High' : pct >= 60 ? 'Medium' : 'Low');

    if (level === 'High') {
      return (
        <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          High Conf ({pct}%)
        </span>
      );
    }
    if (level === 'Medium') {
      return (
        <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          Medium ({pct}%)
        </span>
      );
    }
    return (
      <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold bg-rose-50 text-rose-700 border border-rose-200">
        Low ({pct}%)
      </span>
    );
  };

  const steps = [
    { num: 1, title: 'FILE INGESTION', desc: 'PDF drag & drop' },
    { num: 2, title: 'HEADER EXTRACTION', desc: 'Metadata & confidence' },
    { num: 3, title: 'STORAGE & CUSTODY', desc: 'Physical coordinates' },
    { num: 4, title: 'REVIEW & SIGN', desc: '21 CFR Part 11 sign-off' }
  ];

  if (completedDoc) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 max-w-2xl mx-auto text-center space-y-6">
        <div className="w-16 h-16 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center mx-auto">
          <CheckCircle className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-900">Document Successfully Ingested & Stored</h2>
          <p className="text-xs text-slate-500 mt-1">
            Registered into VidyaGxP Archive under strict regulatory compliance.
          </p>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-left text-xs space-y-2">
          <div className="flex justify-between">
            <span className="text-slate-500">Document Number:</span>
            <span className="font-mono font-bold text-orange-700">{completedDoc.documentNumber}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Title:</span>
            <span className="font-medium text-slate-800 truncate max-w-xs">{completedDoc.title}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Physical Vault Location:</span>
            <span className="font-mono text-slate-700">{completedDoc.storageLocation?.code || 'Assigned'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Current Custodian:</span>
            <span className="font-semibold text-slate-800">{completedDoc.currentCustodian?.name || 'Assigned'}</span>
          </div>
        </div>

        {completedDoc.qrCodeImage && (
          <div className="p-4 border border-slate-200 rounded-xl bg-white inline-block">
            <img src={completedDoc.qrCodeImage} alt="Document QR Code" className="w-36 h-36 mx-auto" />
            <span className="text-[10px] font-mono text-slate-400 block mt-2">
              Scan to verify binder physical custody
            </span>
          </div>
        )}

        <div className="flex items-center justify-center gap-3 pt-4">
          <button
            onClick={() => navigate(`/documents/${completedDoc._id}`)}
            className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-lg shadow-sm transition"
          >
            Open Document Details
          </button>
          <button
            onClick={() => {
              setCompletedDoc(null);
              setSelectedFile(null);
              setFilePreviewUrl(null);
              setCurrentStep(1);
            }}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg border border-slate-300 transition"
          >
            Upload Another Document
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Wizard Header & Stepper */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">GxP Document Ingestion Pipeline</h1>
            <p className="text-xs text-slate-500">
              Scan → Auto-extract header → Auto-classify → Store physically → E-Sign.    
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-orange-700 bg-orange-50 px-3 py-1.5 rounded-lg border border-orange-200">
            <FileCheck2 className="w-4 h-4" />
            <span>Step {currentStep} of 4</span>
          </div>
        </div>

        {/* 4-Step Visual Progress Bar */}
        <div className="grid grid-cols-4 gap-3 mt-4">
          {steps.map((st) => (
            <div
              key={st.num}
              className={`p-3 rounded-xl border transition ${
                currentStep === st.num
                  ? 'border-orange-500 bg-orange-50/50 text-orange-950 font-semibold'
                  : currentStep > st.num
                  ? 'border-slate-300 bg-slate-100/60 text-slate-800'
                  : 'border-slate-200 bg-slate-50 text-slate-400'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                  currentStep > st.num ? 'bg-orange-600 text-white' : currentStep === st.num ? 'bg-orange-500 text-white' : 'bg-slate-300 text-slate-700'
                }`}>
                  {currentStep > st.num ? <Check className="w-3 h-3" /> : st.num}
                </span>
                <span className="text-[11px] uppercase tracking-wider">{st.title}</span>
              </div>
              <div className="text-[10px] text-slate-500 mt-1 pl-7">{st.desc}</div>
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* STEP 1: FILE INGESTION */}
      {currentStep === 1 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Dropzone */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 mb-1">Select Document PDF</h2>
              <p className="text-xs text-slate-500 mb-4">
                Upload pharmaceutical SOP, Batch Record (BMR/BPR), or Specification.
              </p>

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleFileDrop}
                className="border-2 border-dashed border-slate-300 hover:border-orange-500 rounded-xl p-8 text-center bg-slate-50/50 hover:bg-orange-50/20 transition cursor-pointer"
                onClick={() => document.getElementById('file-input').click()}
              >
                <input
                  id="file-input"
                  type="file"
                  accept=".pdf,.docx,.doc,.png,.jpg,.jpeg,.tif,.tiff,application/pdf,image/*"
                  className="hidden"
                  onChange={handleFileDrop}
                />
                <div className="w-12 h-12 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center mx-auto mb-3">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <div className="text-xs font-semibold text-slate-800">
                  Click to browse or drag & drop PDF, DOCX, or Scan Image
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Supported formats: PDF, DOCX, PNG, JPG, TIFF up to 25MB
                </div>
              </div>

              {selectedFile && (
                <div className="mt-4 p-3 bg-orange-50 border border-orange-200 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <FileText className="w-5 h-5 text-orange-700" />
                    <div>
                      <div className="text-xs font-semibold text-orange-900 truncate max-w-xs">{selectedFile.name}</div>
                      <div className="text-[10px] text-orange-600">{(selectedFile.size / 1024).toFixed(1)} KB</div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedFile(null);
                      setFilePreviewUrl(null);
                    }}
                    className="text-xs text-rose-600 hover:underline font-medium"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            <div className="pt-6 border-t border-slate-100 mt-6 flex justify-end">
              <button
                disabled={!selectedFile || loading}
                onClick={handleProceedToExtraction}
                className="px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-lg shadow-sm transition flex items-center gap-2 disabled:opacity-50"
              >
                {loading ? 'Running OCR & Header Extraction...' : 'Continue to Header Extraction'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Document Preview Pane */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col">
            <h2 className="text-sm font-bold text-slate-900 mb-2">Document Preview</h2>
            <div className="flex-1 bg-slate-100 rounded-xl border border-slate-200 flex items-center justify-center overflow-hidden min-h-[350px]">
              {filePreviewUrl && selectedFile ? (
                selectedFile.type?.startsWith('image/') ? (
                  <img src={filePreviewUrl} alt={selectedFile.name} className="max-h-[420px] object-contain p-2" />
                ) : /\.docx?$/i.test(selectedFile.name) ? (
                  <div className="text-center p-6 text-slate-600 space-y-2">
                    <FileCheck2 className="w-10 h-10 mx-auto text-orange-600" />
                    <div className="text-xs font-bold">{selectedFile.name}</div>
                    <div className="text-[11px] text-slate-500">Word document ready for XML text & header extraction</div>
                  </div>
                ) : (
                  <iframe
                    src={filePreviewUrl}
                    title="PDF Preview"
                    className="w-full h-full min-h-[400px] border-0"
                  />
                )
              ) : (
                <div className="text-center p-6 text-slate-400">
                  <FileText className="w-10 h-10 mx-auto mb-2 opacity-50" />
                  <span className="text-xs">No file selected yet</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: HEADER EXTRACTION */}
      {currentStep === 2 && (
        <div className="space-y-6">
          {/* Validation & File Integrity Status Banner */}
          {validationInfo && (
            <div className={`p-3 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
              validationInfo.isScannedImagePdf
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}>
              <div className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  {validationInfo.isPdf ? 'PDF Signature Verified (%PDF-)' : 'Document Verified'} • {validationInfo.numPages || 1} Page(s) •{' '}
                  {validationInfo.hasTextLayer
                    ? 'Selectable Text Extracted'
                    : 'Scanned/Image PDF Detected — Verify Metadata Fields Below'}
                </span>
              </div>
              {serverFile?.fileHash && (
                <span className="font-mono text-[10px] opacity-80">
                  SHA-256: {serverFile.fileHash.slice(0, 16)}...
                </span>
              )}
            </div>
          )}

          {/* Duplicate Document Alert (Only when a real duplicate exists in DB) */}
          {duplicateWarning?.detected && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between gap-3 text-xs text-rose-900">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  Duplicate Match ({duplicateWarning.matchType}): <strong className="font-mono">{duplicateWarning.documentNumber}</strong> ({duplicateWarning.title}) already exists in repository.
                </span>
              </div>
              {duplicateWarning.existingId && (
                <button
                  type="button"
                  onClick={() => navigate(`/documents/${duplicateWarning.existingId}`)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-rose-300 text-rose-700 font-semibold shrink-0 cursor-pointer"
                >
                  Open Existing
                </button>
              )}
            </div>
          )}

          {/* Auto-Classification Pill */}
          {classification && (
            <div className="p-3 bg-orange-50 border border-orange-200 rounded-xl flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-orange-600" />
                <span className="font-medium text-orange-950">
                  Auto-Classification Suggestion: <strong className="font-bold">{classification.documentType}</strong> in folder <strong className="font-bold">"{classification.folder}"</strong>
                </span>
              </div>
              <span className="text-[11px] text-orange-800 font-mono">
                Engine: {classification.engine}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: PDF Embedded Viewer */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Source Document (Page 1 of {totalPages})
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  Engine: {serverFile?.extractionSource || 'dynamic-parser'}
                </span>
              </div>
              <div className="flex-1 bg-slate-100 rounded-xl overflow-hidden min-h-[500px] flex items-center justify-center">
                {filePreviewUrl && selectedFile ? (
                  selectedFile.type?.startsWith('image/') ? (
                    <img src={filePreviewUrl} alt={selectedFile.name} className="max-h-[500px] object-contain p-2" />
                  ) : /\.docx?$/i.test(selectedFile.name) ? (
                    <div className="text-center p-6 text-slate-600 space-y-2 max-w-md">
                      <FileCheck2 className="w-10 h-10 mx-auto text-orange-600" />
                      <div className="text-xs font-bold">{selectedFile.name}</div>
                      {ocrData.ocrFullText && (
                        <pre className="text-[10px] text-left bg-white p-3 rounded-lg border border-slate-200 max-h-72 overflow-y-auto whitespace-pre-wrap">
                          {ocrData.ocrFullText.slice(0, 2000)}
                        </pre>
                      )}
                    </div>
                  ) : (
                    <iframe src={filePreviewUrl} title="Source PDF" className="w-full h-full min-h-[500px] border-0" />
                  )
                ) : (
                  <div className="p-6 text-xs text-slate-400 text-center">Preview unavailable</div>
                )}
              </div>
            </div>

            {/* Right: Extracted Metadata Form */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h2 className="text-sm font-bold text-slate-900">Extracted Header Fields</h2>
                <span className="text-[11px] text-slate-400">Review & edit verified values</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className={`text-xs font-semibold ${fieldErrors.documentNumber ? 'text-rose-700' : 'text-slate-700'}`}>
                      Document No. <span className="text-rose-600">*</span>
                    </label>
                    {renderConfidenceBadge('documentNumber')}
                  </div>
                  <input
                    type="text"
                    value={metadata.documentNumber}
                    onChange={(e) => handleFieldChange('documentNumber', e.target.value)}
                    placeholder="e.g. MP/PQR/TB/24/001 or SOP/QA/001"
                    className={`w-full px-3 py-1.5 text-xs font-mono font-semibold border rounded-lg focus:ring-2 ${
                      fieldErrors.documentNumber
                        ? 'border-rose-500 bg-rose-50/40 text-rose-900 focus:ring-rose-500/20 focus:border-rose-600'
                        : 'border-slate-300 focus:ring-orange-500/20 focus:border-orange-600'
                    }`}
                  />
                  {fieldErrors.documentNumber && (
                    <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.documentNumber}</p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className={`text-xs font-semibold ${fieldErrors.version ? 'text-rose-700' : 'text-slate-700'}`}>
                      Version <span className="text-rose-600">*</span>
                    </label>
                    {renderConfidenceBadge('version')}
                  </div>
                  <input
                    type="text"
                    value={metadata.version}
                    onChange={(e) => handleFieldChange('version', e.target.value)}
                    placeholder="e.g. 01 or 1.0"
                    className={`w-full px-3 py-1.5 text-xs font-mono border rounded-lg focus:ring-2 ${
                      fieldErrors.version
                        ? 'border-rose-500 bg-rose-50/40 text-rose-900 focus:ring-rose-500/20 focus:border-rose-600'
                        : 'border-slate-300 focus:ring-orange-500/20 focus:border-orange-600'
                    }`}
                  />
                  {fieldErrors.version && (
                    <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.version}</p>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className={`text-xs font-semibold ${fieldErrors.title ? 'text-rose-700' : 'text-slate-700'}`}>
                    Title <span className="text-rose-600">*</span>
                  </label>
                  {renderConfidenceBadge('title')}
                </div>
                <input
                  type="text"
                  value={metadata.title}
                  onChange={(e) => handleFieldChange('title', e.target.value)}
                  placeholder="Enter full document title"
                  className={`w-full px-3 py-1.5 text-xs font-medium border rounded-lg focus:ring-2 ${
                    fieldErrors.title
                      ? 'border-rose-500 bg-rose-50/40 text-rose-900 focus:ring-rose-500/20 focus:border-rose-600'
                      : 'border-slate-300 focus:ring-orange-500/20 focus:border-orange-600'
                  }`}
                />
                {fieldErrors.title && (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.title}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className={`text-xs font-semibold ${fieldErrors.department ? 'text-rose-700' : 'text-slate-700'}`}>
                      Department <span className="text-rose-600">*</span>
                    </label>
                    {renderConfidenceBadge('department')}
                  </div>
                  <select
                    value={metadata.department}
                    onChange={(e) => handleFieldChange('department', e.target.value)}
                    className={`w-full px-3 py-1.5 text-xs border rounded-lg focus:ring-2 bg-white ${
                      fieldErrors.department
                        ? 'border-rose-500 bg-rose-50/40 text-rose-900 focus:ring-rose-500/20 focus:border-rose-600'
                        : 'border-slate-300 focus:ring-orange-500/20 focus:border-orange-600'
                    }`}
                  >
                    <option value="">-- Select Department --</option>
                    {Array.from(
                      new Set([
                        ...masterDepartments,
                        'Quality Assurance',
                        'Quality Control',
                        'Production',
                        'Regulatory Affairs',
                        'Research & Development',
                        'Warehouse & Logistics',
                        'Engineering',
                        'Microbiology',
                        'Document Control',
                        ...(metadata.department ? [metadata.department] : [])
                      ])
                    ).map((dp) => (
                      <option key={dp} value={dp}>{dp}</option>
                    ))}
                  </select>
                  {fieldErrors.department && (
                    <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.department}</p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">Batch No. (BMR/BPR)</label>
                    {renderConfidenceBadge('batchNumber')}
                  </div>
                  <input
                    type="text"
                    value={metadata.batchNumber}
                    onChange={(e) => handleFieldChange('batchNumber', e.target.value)}
                    placeholder="Enter batch / lot number"
                    className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500/20 focus:border-orange-600"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">Product</label>
                  {renderConfidenceBadge('product')}
                </div>
                <input
                  type="text"
                  value={metadata.product}
                  onChange={(e) => handleFieldChange('product', e.target.value)}
                  placeholder="Enter product or material name"
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500/20 focus:border-orange-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">Effective / Mfg. Date</label>
                    {renderConfidenceBadge('effectiveDate')}
                  </div>
                  <input
                    type="date"
                    value={metadata.effectiveDate ? metadata.effectiveDate.split('T')[0] : ''}
                    onChange={(e) => handleFieldChange('effectiveDate', e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500/20 focus:border-orange-600"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">Review / Expiry Date</label>
                    {renderConfidenceBadge('reviewDate')}
                  </div>
                  <input
                    type="date"
                    value={metadata.reviewDate ? metadata.reviewDate.split('T')[0] : ''}
                    onChange={(e) => handleFieldChange('reviewDate', e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500/20 focus:border-orange-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-slate-600">Prepared by</label>
                    {renderConfidenceBadge('preparedBy')}
                  </div>
                  <input
                    type="text"
                    value={metadata.preparedBy}
                    onChange={(e) => handleFieldChange('preparedBy', e.target.value)}
                    placeholder="Author / Initiator"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500/20 focus:border-orange-600"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-slate-600">Reviewed by</label>
                    {renderConfidenceBadge('reviewedBy')}
                  </div>
                  <input
                    type="text"
                    value={metadata.reviewedBy}
                    onChange={(e) => handleFieldChange('reviewedBy', e.target.value)}
                    placeholder="Reviewer"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500/20 focus:border-orange-600"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-slate-600">Approved by</label>
                    {renderConfidenceBadge('approvedBy')}
                  </div>
                  <input
                    type="text"
                    value={metadata.approvedBy}
                    onChange={(e) => handleFieldChange('approvedBy', e.target.value)}
                    placeholder="Approver"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500/20 focus:border-orange-600"
                  />
                </div>
              </div>

              {/* Navigation Buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="px-4 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to File
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleProceedToExtraction}
                    className="px-3.5 py-2 border border-orange-300 bg-orange-50 hover:bg-orange-100 text-orange-800 text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    {loading ? 'Re-fetching...' : 'Re-Extract Fields'}
                  </button>
                  <button
                    type="button"
                    onClick={handleValidateStep2}
                    className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-lg shadow-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    Continue to Storage & Custody <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: STORAGE & CUSTODY */}
      {currentStep === 3 && (
        <div className="space-y-6">
          {/* Smart Top-3 Storage Recommendations */}
          {(storageSuggestions?.length > 0 || storageRecommendation) && (
            <div className="bg-gradient-to-r from-orange-50 via-white to-slate-50 border border-orange-200 p-4 rounded-2xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                  <Box className="w-4 h-4 text-orange-600" />
                  Top Smart Storage Recommendations (5-Factor GxP Match)
                </div>
                <button
                  type="button"
                  onClick={handleApplyRecommendation}
                  className="px-3 py-1 bg-orange-600 hover:bg-orange-700 text-white text-[11px] font-semibold rounded-lg shadow-xs shrink-0 transition cursor-pointer"
                >
                  Apply #1 Suggestion
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {(storageSuggestions?.length > 0 ? storageSuggestions : [storageRecommendation]).filter(Boolean).slice(0, 3).map((sug, sIdx) => {
                  const isPicked = selectedLocationId === sug.locationId;
                  return (
                    <button
                      key={sug.locationId || sIdx}
                      type="button"
                      onClick={() => setSelectedLocationId(sug.locationId)}
                      className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                        isPicked
                          ? 'bg-orange-600/10 border-orange-500 ring-2 ring-orange-500/20'
                          : 'bg-white border-slate-200 hover:border-orange-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-orange-800">{sug.code}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-900 font-semibold">
                          #{sIdx + 1} • {sug.occupancyPercentage ?? 0}% full
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">{sug.reason}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Physical Storage Location Hierarchy */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                <Building className="w-4 h-4 text-orange-600" />
                <h2 className="text-sm font-bold text-slate-900">Physical Storage Coordinates</h2>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assigned Storage Location (7-Level Rack/Section/Set) *
                </label>
                <select
                  value={selectedLocationId}
                  onChange={(e) => setSelectedLocationId(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500/20 focus:border-orange-600 bg-white"
                >
                  <option value="">-- Select Validated Storage Vault --</option>
                  {storageLocations.map((loc) => (
                    <option key={loc._id} value={loc._id} disabled={loc.status === 'Full'}>
                      {loc.code} ({loc.building} - {loc.department}) [{loc.currentOccupancy}/{loc.capacity} slots] {loc.status === 'Full' ? '(FULL)' : ''}
                    </option>
                  ))}
                </select>
                {storageLocations.length === 0 && (
                  <div className="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2">
                    <span>No physical storage locations exist yet.</span>
                    <button
                      type="button"
                      onClick={() => navigate('/physical/storage-map')}
                      className="px-2.5 py-1 bg-orange-600 text-white rounded-md font-semibold shrink-0 cursor-pointer"
                    >
                      Generate Locations
                    </button>
                  </div>
                )}
                {selectedLocationId && (() => {
                  const chosenLoc = storageLocations.find((l) => l._id === selectedLocationId);
                  if (!chosenLoc) return null;
                  const nextPos = (chosenLoc.currentOccupancy || 0) + 1;
                  return (
                    <div className="mt-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 font-mono flex items-center justify-between">
                      <span>Will be stored at position:</span>
                      <strong className="font-bold">{chosenLoc.code}-{nextPos} (Slot #{nextPos})</strong>
                    </div>
                  );
                })()}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Box / Binder Identifier</label>
                  <input
                    type="text"
                    value={boxNumber}
                    onChange={(e) => setBoxNumber(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Physical File #</label>
                  <input
                    type="text"
                    value={fileNumber}
                    placeholder={`${metadata.documentNumber}-F1`}
                    onChange={(e) => setFileNumber(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
                <div className="font-semibold text-slate-700">Location Coordinate Hierarchy:</div>
                <div className="text-slate-500 text-[11px]">
                  Building → Area → Room → Rack → Shelf → Bin → Box
                </div>
              </div>
            </div>

            {/* Custody Assignment */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                <UserCheck className="w-4 h-4 text-orange-600" />
                <h2 className="text-sm font-bold text-slate-900">Chain of Custody & Physical Copies</h2>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Designated Accountable Custodian *
                </label>
                <select
                  value={selectedCustodianId}
                  onChange={(e) => setSelectedCustodianId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500/20 focus:border-orange-600 bg-white"
                >
                  <option value="">-- Assign Responsible Personnel --</option>
                  {usersList.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} ({u.role} - {u.department})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Number of Authorized Physical Copies
                </label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={physicalCopies}
                  onChange={(e) => setPhysicalCopies(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Custody Assignment Remarks
                </label>
                <textarea
                  rows="2"
                  value={custodyRemarks}
                  onChange={(e) => setCustodyRemarks(e.target.value)}
                  placeholder="e.g. Master original archived in central vault; 1 controlled copy to QC lab"
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                ></textarea>
              </div>
            </div>
          </div>

          {/* Navigation Buttons */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setCurrentStep(2)}
              className="px-4 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Metadata
            </button>
            <button
              type="button"
              disabled={!selectedLocationId || !selectedCustodianId}
              onClick={() => setCurrentStep(4)}
              className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-lg shadow-sm flex items-center gap-1.5 disabled:opacity-50"
            >
              Continue to Review & Sign <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: REVIEW & SIGN */}
      {currentStep === 4 && (
        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6 max-w-4xl mx-auto">
          <div>
            <h2 className="text-base font-bold text-slate-900">Step 4: Final GxP Review & Electronic Signature</h2>
            <p className="text-xs text-slate-500">
              Verify all extracted metadata and physical storage allocations before 21 CFR Part 11 sign-off.
            </p>
          </div>

          {/* Review Summary Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs">
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Document No.</span>
              <span className="font-mono font-bold text-orange-700 text-sm">{metadata.documentNumber}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Title</span>
              <span className="font-semibold text-slate-800 truncate block">{metadata.title}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Version</span>
              <span className="font-mono text-slate-700">{metadata.version}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Department</span>
              <span className="font-medium text-slate-800">{metadata.department}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Product</span>
              <span className="font-medium text-slate-800 truncate block">{metadata.product || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Batch No. (BMR/BPR)</span>
              <span className="font-mono text-slate-700">{metadata.batchNumber || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Effective / Mfg. Date</span>
              <span className="font-mono text-slate-700">{metadata.effectiveDate || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Review / Expiry Date</span>
              <span className="font-mono text-slate-700">{metadata.reviewDate || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Prepared / Reviewed / Approved</span>
              <span className="font-medium text-slate-700 truncate block">
                {[metadata.preparedBy, metadata.reviewedBy, metadata.approvedBy].filter(Boolean).join(' / ') || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Physical Location</span>
              <span className="font-mono font-bold text-slate-800">
                {storageLocations.find(l => l._id === selectedLocationId)?.code || 'Assigned'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Designated Custodian</span>
              <span className="font-semibold text-orange-800">
                {usersList.find(u => u._id === selectedCustodianId)?.name || 'Assigned'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Physical Copies</span>
              <span className="font-mono font-bold text-slate-800">{physicalCopies}</span>
            </div>
          </div>

          {/* 21 CFR Part 11 Electronic Signature Box */}
          <div className="p-6 border-2 border-orange-200 dark:border-orange-800/80 rounded-2xl bg-gradient-to-b from-orange-50/40 via-white to-orange-50/20 dark:from-slate-850 dark:via-slate-900 dark:to-slate-850 space-y-4 shadow-sm">
            <div className="flex items-center gap-2 pb-2 border-b border-orange-100 dark:border-orange-900/40">
              <div className="w-7 h-7 rounded-lg bg-orange-600 text-white flex items-center justify-center shadow-xs">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-orange-950 dark:text-orange-400 uppercase tracking-wide">
                  21 CFR Part 11 Electronic Signature Attestation
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  By signing, you confirm this action is attributable to you and legally equivalent to your handwritten signature.
                </p>
              </div>
            </div>

            {/* Signer & Meaning of Signature */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Signer (Attributable Operator)
                </label>
                <input
                  type="text"
                  readOnly
                  disabled
                  value={`${user?.name || 'Authorized Operator'} (${user?.employeeId || user?.email || 'EMP-AM-01'})`}
                  className="w-full px-3 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Meaning of Signature *
                </label>
                <select
                  value={signatureMeaning}
                  onChange={(e) => setSignatureMeaning(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 font-medium cursor-pointer"
                >
                  <option value="Author / Ingestion Attestation">Author / Ingestion Attestation</option>
                  <option value="Reviewer Verification">Reviewer Verification</option>
                  <option value="Release & Approval for Archival">Release & Approval for Archival</option>
                </select>
              </div>
            </div>

            {/* Reason for change / Ingestion Justification */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Ingestion Justification / Reason for Ingestion *
              </label>
              <textarea
                rows="2"
                value={signatureReason}
                onChange={(e) => setSignatureReason(e.target.value)}
                placeholder="State regulatory or operational justification for registering this GxP record..."
                className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              />
            </div>

            {/* Password Re-authentication Field */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Security Password (Live Re-Authentication) *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={signaturePassword}
                  onChange={(e) => setSignaturePassword(e.target.value)}
                  placeholder="Enter your account password to verify identity..."
                  className="w-full px-3 py-2 pr-10 text-xs border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition cursor-pointer"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                Strict 21 CFR Part 11: Real password verification required to authenticate this digital record.
              </p>
            </div>

            {/* Legal Confirmation Checkbox */}
            <div className="pt-2 border-t border-orange-100 dark:border-orange-900/40 flex items-start gap-3">
              <input
                id="sign-check"
                type="checkbox"
                checked={signatureChecked}
                onChange={(e) => setSignatureChecked(e.target.checked)}
                className="w-4 h-4 mt-0.5 text-orange-600 rounded border-slate-300 dark:border-slate-700 focus:ring-orange-500 cursor-pointer"
              />
              <label htmlFor="sign-check" className="text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer leading-relaxed">
                I, <strong>{user?.name || 'Authorized Operator'}</strong> ({user?.employeeId || 'EMP'}), verify under penalty of regulatory non-compliance that the metadata and physical location registered for document <strong className="font-mono text-orange-700 dark:text-orange-400">{metadata.documentNumber}</strong> are accurate, truthful, and authorized.
              </label>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button3D
              type="button"
              variant="light"
              size="md"
              onClick={() => setCurrentStep(3)}
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1.5" /> Back to Storage
            </Button3D>
            <Button3D
              type="button"
              variant="primary"
              size="md"
              disabled={!signatureChecked || !signaturePassword.trim() || loading}
              onClick={handleFinalSubmit}
            >
              {loading ? 'Verifying 21 CFR Signature...' : 'Sign & Complete Ingestion'}
              <Check className="w-4 h-4 ml-1.5" />
            </Button3D>
          </div>
        </div>
      )}
    </div>
  );
};

