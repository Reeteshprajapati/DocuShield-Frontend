import api from './api';

export * from './authService';
export * from './documentService';

export const storageService = {
  getLocations: async (params = {}) => {
    const res = await api.get('/storage/locations', { params });
    return res.data;
  },
  getHierarchy: async () => {
    const res = await api.get('/storage/hierarchy');
    return res.data;
  },
  getLocationById: async (id) => {
    const res = await api.get(`/storage/locations/${id}`);
    return res.data;
  },
  moveDocument: async (documentId, newLocationId, remarks) => {
    const res = await api.post('/storage/move-document', { documentId, newLocationId, remarks });
    return res.data;
  },
  generateLocations: async (data) => {
    const res = await api.post('/storage/generate', data);
    return res.data;
  },
  deleteLocation: async (id) => {
    const res = await api.delete(`/storage/locations/${id}`);
    return res.data;
  },
  getRecommendations: async (params = {}) => {
    const res = await api.get('/storage/recommend', { params });
    return res.data;
  },
  previewInsertPosition: async (locationId, targetPosition) => {
    const res = await api.post('/storage/preview-insert', { locationId, targetPosition });
    return res.data;
  },
  insertAtPosition: async (data) => {
    const res = await api.post('/storage/insert-at-position', data);
    return res.data;
  },
  getRelabelTasks: async (params = {}) => {
    const res = await api.get('/storage/relabel-tasks', { params });
    return res.data;
  },
  scanRelabelItem: async (taskId, data) => {
    const res = await api.post(`/storage/relabel-tasks/${taskId}/scan-item`, data);
    return res.data;
  },
  reportMissing: async (documentId, reason) => {
    const res = await api.post('/storage/report-missing', { documentId, reason });
    return res.data;
  }
};

export const requestService = {
  createRequest: async (data) => {
    const res = await api.post('/requests', data);
    return res.data;
  },
  getRequests: async (params = {}) => {
    const res = await api.get('/requests', { params });
    return res.data;
  },
  getRequestById: async (id) => {
    const res = await api.get(`/requests/${id}`);
    return res.data;
  },
  cancelRequest: async (id) => {
    const res = await api.put(`/requests/${id}/cancel`);
    return res.data;
  }
};

export const approvalService = {
  getApprovals: async (params = {}) => {
    const res = await api.get('/approvals', { params });
    return res.data;
  },
  approve: async (id, comments, signatureMeaning, password, email) => {
    const res = await api.post(`/approvals/${id}/approve`, {
      comments,
      signatureMeaning,
      password,
      email,
      username: email
    });
    return res.data;
  },
  reject: async (id, comments) => {
    const res = await api.post(`/approvals/${id}/reject`, { comments });
    return res.data;
  }
};

export const checkoutService = {
  getCheckouts: async (params = {}) => {
    const res = await api.get('/checkouts', { params: { ...params, _t: Date.now() } });
    return res.data;
  },
  checkout: async (data) => {
    const res = await api.post('/checkouts', data);
    return res.data;
  },
  returnDocument: async (id, conditionOnReturn, remarks, binScanned, extra = {}) => {
    const res = await api.post(`/checkouts/${id}/return`, {
      conditionOnReturn,
      remarks,
      binScanned,
      ...extra
    });
    return res.data;
  },
  remindBorrower: async (id) => {
    const res = await api.post(`/checkouts/${id}/remind`);
    return res.data;
  }
};

export const handoverService = {
  getHandovers: async (params = {}) => {
    const res = await api.get('/handovers', { params });
    return res.data;
  },
  createHandover: async (data) => {
    const res = await api.post('/handovers', data);
    return res.data;
  },
  createEmployeeExitHandover: async (data) => {
    const res = await api.post('/handovers/employee-exit', data);
    return res.data;
  },
  acceptHandover: async (id, remarks = '', scannedDocumentIds = []) => {
    const res = await api.post(`/handovers/${id}/accept`, { remarks, scannedDocumentIds });
    return res.data;
  },
  rejectHandover: async (id, reason) => {
    const res = await api.post(`/handovers/${id}/reject`, { reason });
    return res.data;
  }
};

export const auditService = {
  getPhysicalAudits: async (params = {}) => {
    const res = await api.get('/audits', { params });
    return res.data;
  },
  getPhysicalAuditById: async (id) => {
    const res = await api.get(`/audits/${id}`);
    return res.data;
  },
  createPhysicalAudit: async (data) => {
    const res = await api.post('/audits', data);
    return res.data;
  },
  verifyItem: async (auditId, itemData) => {
    const res = await api.put(`/audits/${auditId}/verify-item`, itemData);
    return res.data;
  },
  logUnexpectedItem: async (auditId, data) => {
    const res = await api.post(`/audits/${auditId}/unexpected`, data);
    return res.data;
  },
  applyCorrectiveAction: async (auditId, data) => {
    const res = await api.post(`/audits/${auditId}/corrective-action`, data);
    return res.data;
  },
  completeAudit: async (auditId, findings, correctiveActions) => {
    const res = await api.post(`/audits/${auditId}/complete`, { findings, correctiveActions });
    return res.data;
  },
  getAuditTrailLogs: async (params = {}) => {
    const res = await api.get('/audit-logs', { params });
    return res.data;
  },
  verifyIntegrity: async () => {
    const res = await api.get('/audit-logs/verify-integrity');
    return res.data;
  }
};

export const retrievalService = {
  getLists: async (params = {}) => {
    const res = await api.get('/retrievals', { params });
    return res.data;
  },
  getListById: async (id) => {
    const res = await api.get(`/retrievals/${id}`);
    return res.data;
  },
  createList: async (data) => {
    const res = await api.post('/retrievals', data);
    return res.data;
  },
  scanPickItem: async (id, data) => {
    const res = await api.post(`/retrievals/${id}/pick`, data);
    return res.data;
  },
  handToAuditor: async (id, data) => {
    const res = await api.post(`/retrievals/${id}/handover`, data);
    return res.data;
  },
  scanReturnItem: async (id, data) => {
    const res = await api.post(`/retrievals/${id}/return`, data);
    return res.data;
  },
  closeList: async (id) => {
    const res = await api.post(`/retrievals/${id}/close`);
    return res.data;
  },
  getDigitalAuditPack: async (id) => {
    const res = await api.get(`/retrievals/${id}/audit-pack`);
    return res.data;
  }
};

export const reportService = {
  getOverview: async (params = {}) => {
    const res = await api.get('/reports/overview', { params });
    return res.data;
  },
  getDashboardStats: async () => {
    const res = await api.get('/dashboard/stats');
    return res.data;
  },
  getDashboardCharts: async () => {
    const res = await api.get('/dashboard/charts');
    return res.data;
  },
  getDashboardWidgets: async () => {
    const res = await api.get('/dashboard/widgets');
    return res.data;
  }
};

export const notificationService = {
  getNotifications: async () => {
    const res = await api.get('/notifications');
    return res.data;
  },
  markRead: async (id) => {
    const res = await api.put(`/notifications/${id}/read`);
    return res.data;
  },
  markAllRead: async () => {
    const res = await api.put('/notifications/mark-all-read');
    return res.data;
  }
};

export const masterDataService = {
  getMasterData: async () => {
    const res = await api.get('/master-data');
    return res.data;
  },
  createDepartment: async (data) => {
    const res = await api.post('/master-data/departments', data);
    return res.data;
  },
  updateDepartment: async (id, data) => {
    const res = await api.put(`/master-data/departments/${id}`, data);
    return res.data;
  },
  createDocumentType: async (data) => {
    const res = await api.post('/master-data/document-types', data);
    return res.data;
  },
  updateDocumentType: async (id, data) => {
    const res = await api.put(`/master-data/document-types/${id}`, data);
    return res.data;
  },
  createStorageLocation: async (data) => {
    const res = await api.post('/master-data/locations', data);
    return res.data;
  },
  createClassificationRule: async (data) => {
    const res = await api.post('/master-data/classification-rules', data);
    return res.data;
  },
  updateClassificationRule: async (id, data) => {
    const res = await api.put(`/master-data/classification-rules/${id}`, data);
    return res.data;
  },
  deleteClassificationRule: async (id, reason) => {
    const res = await api.delete(`/master-data/classification-rules/${id}`, { data: { reason } });
    return res.data;
  },
  testClassificationRule: async (rule, sampleText) => {
    const res = await api.post('/master-data/classification-rules/test', { rule, sampleText });
    return res.data;
  },
  createBatchCategory: async (data) => {
    const res = await api.post('/master-data/batch-categories', data);
    return res.data;
  },
  updateBatchCategory: async (id, data) => {
    const res = await api.put(`/master-data/batch-categories/${id}`, data);
    return res.data;
  },
  createProduct: async (data) => {
    const res = await api.post('/master-data/products', data);
    return res.data;
  },
  updateProduct: async (id, data) => {
    const res = await api.put(`/master-data/products/${id}`, data);
    return res.data;
  },
  createBuildingRoom: async (data) => {
    const res = await api.post('/master-data/buildings-rooms', data);
    return res.data;
  },
  updateBuildingRoom: async (id, data) => {
    const res = await api.put(`/master-data/buildings-rooms/${id}`, data);
    return res.data;
  },
  getUsers: async (params = {}) => {
    const res = await api.get('/users', { params });
    return res.data;
  },
  createUser: async (data) => {
    const res = await api.post('/users', data);
    return res.data;
  },
  updateUser: async (id, data) => {
    const res = await api.put(`/users/${id}`, data);
    return res.data;
  }
};

export const settingService = {
  getSettings: async () => {
    const res = await api.get('/settings');
    return res.data;
  },
  updateSettings: async (data) => {
    const res = await api.put('/settings', data);
    return res.data;
  }
};

export const governanceService = {
  getControlledCopies: async (params = {}) => {
    const res = await api.get('/governance/controlled-copies', { params });
    return res.data;
  },
  issueControlledCopy: async (data) => {
    const res = await api.post('/governance/controlled-copies/issue', data);
    return res.data;
  },
  recallControlledCopy: async (id, reason) => {
    const res = await api.post(`/governance/controlled-copies/${id}/recall`, { reason });
    return res.data;
  },
  getRelatedAndDiff: async (docId, params = {}) => {
    const res = await api.get(`/governance/documents/${docId}/diff`, { params });
    return res.data;
  },
  getRetentionRules: async () => {
    const res = await api.get('/governance/retention-rules');
    return res.data;
  },
  upsertRetentionRule: async (data) => {
    const res = await api.post('/governance/retention-rules', data);
    return res.data;
  },
  overrideRetentionDate: async (docId, data) => {
    const res = await api.post(`/governance/documents/${docId}/override-retention`, data);
    return res.data;
  },
  getDestructionBuckets: async () => {
    const res = await api.get('/governance/destruction/buckets');
    return res.data;
  },
  requestDestruction: async (data) => {
    const res = await api.post('/governance/destruction/request', data);
    return res.data;
  },
  approveDestruction: async (id, data) => {
    const res = await api.post(`/governance/destruction/${id}/approve`, data);
    return res.data;
  },
  executeDoerDestruction: async (id, data) => {
    const res = await api.post(`/governance/destruction/${id}/execute-doer`, data);
    return res.data;
  },
  verifyDestruction: async (id, data) => {
    const res = await api.post(`/governance/destruction/${id}/verify`, data);
    return res.data;
  }
};

