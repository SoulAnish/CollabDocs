
import axios from 'axios';

const API = axios.create({
    baseURL: `${import.meta.env.VITE_API_URL || ''}/api/versions`,
    withCredentials: true
});

// Get all versions of a document
export const getVersions = (documentId) =>
    API.get(`/${documentId}`);

// Create a new document version
export const createVersion = (documentId, versionData) =>
    API.post(`/${documentId}`, versionData);

// Restore a previous document version
export const restoreVersion = (documentId, versionId) =>
    API.post(`/${documentId}/restore/${versionId}`);

export default API;
