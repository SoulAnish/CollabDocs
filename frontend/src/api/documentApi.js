
import axios from 'axios';

// Backend API base URL
const API = axios.create({
    baseURL: `${import.meta.env.VITE_API_URL || ''}/api/documents`,
    withCredentials: true
});

// 1. Fetch all documents
export const getAllDocuments = () => API.get('/');

// 2. Fetch a single document
export const getDocumentById = (id) => API.get(`/${id}`);

// 3. Create a document
export const createDocument = (documentData) =>
    API.post('/', documentData);

// 4. Update a document
export const updateDocument = (id, documentData) =>
    API.put(`/${id}`, documentData);

// 5. Delete a document
export const deleteDocument = (id) =>
    API.delete(`/${id}`);
