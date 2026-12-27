
import axios from 'axios';

const API = axios.create({
    baseURL: `${import.meta.env.VITE_API_URL || ''}/api/notifications`,
    withCredentials: true
});

// Get all notifications
export const getNotifications = () =>
    API.get('/');

// Mark one notification as read
export const markNotificationRead = (notificationId) =>
    API.patch(`/${notificationId}/read`);

// Mark all notifications as read
export const markAllNotificationsRead = () =>
    API.patch('/read-all');
