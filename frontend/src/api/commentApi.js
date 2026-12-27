
import axios from 'axios';

const API = axios.create({
    baseURL: `${import.meta.env.VITE_API_URL || ''}/api/comments`,
    withCredentials: true
});

// Get all comments for a document
export const getComments = (documentId) =>
    API.get(`/${documentId}`);

// Create a comment or reply
export const createComment = (documentId, commentData) =>
    API.post(`/${documentId}`, commentData);

export const toggleCommentResolved = (documentId, commentId) =>
    API.patch(`/${documentId}/${commentId}/resolve`);

export default API;
