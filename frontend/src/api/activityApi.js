
import axios from 'axios';

const API = axios.create({
    baseURL: `${import.meta.env.VITE_API_URL || ''}/api/activities`,
    withCredentials: true
});

// Fetch document activity history
export const getActivities = (documentId) =>
    API.get(`/${documentId}`);
