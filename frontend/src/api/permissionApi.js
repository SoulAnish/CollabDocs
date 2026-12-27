
import axios from 'axios';

const API = axios.create({
    baseURL: `${import.meta.env.VITE_API_URL || ''}/api/permissions`,
    withCredentials: true
});

// Share document with another user
export const shareDocument = (documentId, data) =>
    API.post(`/${documentId}/share`, data);

// Get all collaborators
export const getCollaborators = (documentId) =>
    API.get(`/${documentId}/collaborators`);

// Change collaborator role
export const updateCollaboratorRole = (documentId, userId, role) =>
    API.patch(`/${documentId}/permissions/${userId}`, { role });

// Revoke collaborator access
export const removeCollaborator = (documentId, userId) =>
    API.delete(`/${documentId}/permissions/${userId}`);

export default API;
