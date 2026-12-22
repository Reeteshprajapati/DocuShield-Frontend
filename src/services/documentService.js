import api from './api';

export const documentService = {
  // Step 1 -> Step 2: Upload file and extract metadata
  extractMetadata: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post('/documents/extract', formData, {
      timeout: 60000
    });
    return response.data;
  },

  checkDuplicate: async (criteria) => {
    const response = await api.post('/documents/check-duplicate', criteria);
    return response.data;
  },

  // Step 4: Finalize creation
  createDocument: async (documentData) => {
    const response = await api.post('/documents', documentData);
    return response.data;
  },

  getDocuments: async (params = {}) => {
    const response = await api.get('/documents', { params });
    return response.data;
  },

  getDocumentById: async (id) => {
    const response = await api.get(`/documents/${id}`);
    return response.data;
  },

  updateMetadata: async (id, data) => {
    const response = await api.put(`/documents/${id}/metadata`, data);
    return response.data;
  },

  getDocumentQR: async (id) => {
    const response = await api.get(`/documents/${id}/qr`);
    return response.data;
  },

  getDocumentAuditTrail: async (id, params = {}) => {
    const response = await api.get(`/documents/${id}/audit-trail`, { params });
    return response.data;
  },

  logDocumentAccess: async (id, accessType = 'Download') => {
    const response = await api.post(`/documents/${id}/log-access`, { accessType });
    return response.data;
  },

  aiSearch: async (query, params = {}) => {
    const response = await api.post('/documents/ai-search', { query, ...params });
    return response.data;
  },

  askAssistant: async (documentId, prompt, mode = 'qa') => {
    const response = await api.post('/assistant/chat', { documentId, prompt, mode }, { timeout: 35000 });
    return response.data;
  },

  askMultiDocAssistant: async (documentIds, prompt) => {
    const response = await api.post('/assistant/chat', { documentIds, prompt, mode: 'compare' }, { timeout: 45000 });
    return response.data;
  },

  recordPeriodicReview: async (id, data) => {
    const response = await api.post(`/documents/${id}/periodic-review`, data);
    return response.data;
  },

  authorizeDestruction: async (id, data) => {
    const response = await api.post(`/documents/${id}/destruction`, data);
    return response.data;
  },

  getDestructionLogs: async () => {
    const response = await api.get('/documents/destruction-logs');
    return response.data;
  },

  getFolderTree: async () => {
    const response = await api.get('/documents/folder-tree');
    return response.data;
  },

  getSavedSearches: async () => {
    const response = await api.get('/documents/saved-searches');
    return response.data;
  },

  createSavedSearch: async (payload) => {
    const response = await api.post('/documents/saved-searches', payload);
    return response.data;
  },

  deleteSavedSearch: async (id) => {
    const response = await api.delete(`/documents/saved-searches/${id}`);
    return response.data;
  },

  purgeSampleDocuments: async (mode = 'broken_or_sample') => {
    const response = await api.post('/documents/purge-samples', { mode });
    return response.data;
  }
};

