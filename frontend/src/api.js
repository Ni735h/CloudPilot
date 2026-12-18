
const API_BASE_URL = "http://localhost:8001";
const TOKEN_KEY = "cloudpilot_access_token";

// ------------------------------------
// Token management
// ------------------------------------

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

// ------------------------------------
// Common API request handler
// ------------------------------------

async function apiRequest(path, options = {}) {
  const token = getToken();

  const headers = {
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    clearToken();

    window.dispatchEvent(
      new Event("cloudpilot:unauthorized")
    );

    throw new Error(
      "Your session has expired. Please log in again."
    );
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));

    throw new Error(
      error.detail || `Request failed (${response.status}).`
    );
  }

  return response;
}

// ------------------------------------
// JSON request helper
// ------------------------------------

async function jsonRequest(path, body) {
  const response = await apiRequest(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  return response.json();
}

// ------------------------------------
// File download helper
// ------------------------------------

async function downloadFile(path, filename) {
  const response = await apiRequest(path);
  const blob = await response.blob();

  const url = window.URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.URL.revokeObjectURL(url);
}

// ------------------------------------
// File preview helper
// ------------------------------------

async function createDocumentPreview(path) {
  const response = await apiRequest(path);
  const blob = await response.blob();

  return window.URL.createObjectURL(blob);
}

// ------------------------------------
// Authentication
// ------------------------------------

export async function registerUser(data) {
  const result = await jsonRequest("/auth/register", data);

  setToken(result.access_token);

  return result;
}

export async function loginUser(data) {
  const result = await jsonRequest("/auth/login", data);

  setToken(result.access_token);

  return result;
}

export async function getCurrentUser() {
  const response = await apiRequest("/auth/me");

  return response.json();
}

export function logoutUser() {
  clearToken();
}

// ------------------------------------
// PERSONAL DOCUMENTS
// ------------------------------------

// Get only logged-in user's documents.
// Admin also gets only their own documents here.

export async function getDocuments() {
  const response = await apiRequest("/documents/");

  return response.json();
}

// Upload document to logged-in user's account.

export async function uploadDocument(file) {
  const formData = new FormData();

  formData.append("file", file);

  const response = await apiRequest("/documents/upload", {
    method: "POST",
    body: formData,
  });

  return response.json();
}

// Download personal document.

export async function downloadDocument(id, filename) {
  await downloadFile(
    `/documents/${id}/download`,
    filename
  );
}

// Preview personal PDF/image document.

export async function getDocumentPreview(id) {
  return createDocumentPreview(
    `/documents/${id}/download`
  );
}

// Delete personal document.

export async function deleteDocument(id) {
  const response = await apiRequest(`/documents/${id}`, {
    method: "DELETE",
  });

  return response.json();
}

// ------------------------------------
// ADMIN DOCUMENTS
// ------------------------------------

// Get documents belonging to normal users.
// Backend response: { total: number, documents: [] }

export async function getAdminDocuments() {
  const response = await apiRequest("/admin/documents");

  return response.json();
}

// Download a normal user's document as admin.

export async function downloadAdminDocument(id, filename) {
  await downloadFile(
    `/admin/documents/${id}/download`,
    filename
  );
}

// Preview a normal user's PDF/image as admin.

export async function getAdminDocumentPreview(id) {
  return createDocumentPreview(
    `/admin/documents/${id}/download`
  );
}

// Delete a normal user's document as admin.

export async function deleteAdminDocument(id) {
  const response = await apiRequest(
    `/admin/documents/${id}`,
    {
      method: "DELETE",
    }
  );

  return response.json();
}

// ------------------------------------
// Preview URL cleanup
// ------------------------------------

export function revokeDocumentPreview(url) {
  if (url) {
    window.URL.revokeObjectURL(url);
  }
}
