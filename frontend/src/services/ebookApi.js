import axios from 'axios';
import { API_BASE } from './api';

export { API_BASE };

export function resolveMediaUrl(url) {
  if (!url || typeof url !== 'string') {
    return '';
  }
  const trimmed = url.trim();
  if (!trimmed) {
    return '';
  }
  if (trimmed.startsWith('/uploads/')) {
    return `${API_BASE}${trimmed}`;
  }
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return '';
}

function authHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
  };
}

export async function fetchPublicEbooks(params = {}) {
  const response = await axios.get(`${API_BASE}/api/ebooks`, { params });
  return Array.isArray(response.data) ? response.data : [];
}

export async function fetchPublicEbookById(id) {
  const response = await axios.get(`${API_BASE}/api/ebooks/${id}`);
  return response.data;
}

export async function fetchAdminEbooks(token) {
  const response = await axios.get(`${API_BASE}/api/admin/ebooks`, {
    headers: authHeaders(token),
  });
  return Array.isArray(response.data) ? response.data : [];
}

export async function fetchAdminEbookById(id, token) {
  const response = await axios.get(`${API_BASE}/api/admin/ebooks/${id}`, {
    headers: authHeaders(token),
  });
  return response.data;
}

export async function createAdminEbook(payload, token) {
  const response = await axios.post(`${API_BASE}/api/admin/ebooks`, payload, {
    headers: authHeaders(token),
  });
  return response.data;
}

export async function updateAdminEbook(id, payload, token) {
  const response = await axios.put(`${API_BASE}/api/admin/ebooks/${id}`, payload, {
    headers: authHeaders(token),
  });
  return response.data;
}

export async function deleteAdminEbook(id, token) {
  const response = await axios.delete(`${API_BASE}/api/admin/ebooks/${id}`, {
    headers: authHeaders(token),
  });
  return response.data;
}

export async function uploadEbookImage(file, token) {
  const formData = new FormData();
  formData.append('image', file);
  const response = await axios.post(`${API_BASE}/api/admin/ebooks/upload`, formData, {
    headers: authHeaders(token),
  });
  return response.data;
}
