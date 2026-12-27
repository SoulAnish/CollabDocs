
import { useState, useEffect, useRef } from 'react';
import {
    getNotifications,
    markNotificationRead,
    markAllNotificationsRead
} from '../api/notificationApi';

function Navbar({ user, onLogout }) {

    const [notifications, setNotifications] = useState([]);
    const [showNotifications, setShowNotifications] = useState(false);
    const [notificationError, setNotificationError] = useState('');
    // Reference for detecting clicks outside notifications
    const notificationRef = useRef(null);

    // Fetch notifications
    const fetchNotifications = async () => {
        try {
            const response = await getNotifications();

            setNotifications(response.data.notifications || []);
            setNotificationError('');

        } catch (error) {
            console.error('Failed to fetch notifications:', error);
            setNotificationError('Failed to load notifications.');
        }
    };

    useEffect(() => {
        if (user) {
            fetchNotifications();
        }
    }, [user]);

    // Close notification panel when clicking outside
useEffect(() => {
    const handleOutsideClick = (event) => {
        if (
            notificationRef.current &&
            !notificationRef.current.contains(event.target)
        ) {
            setShowNotifications(false);
        }
    };

    document.addEventListener('mousedown', handleOutsideClick);

    return () => {
        document.removeEventListener('mousedown', handleOutsideClick);
    };
}, []);

    // Count unread notifications
    const unreadCount = notifications.filter(
        (notification) => !notification.isRead
    ).length;

    // Mark one notification as read
    const handleMarkRead = async (notificationId) => {
        try {
            await markNotificationRead(notificationId);

            setNotifications((previous) =>
                previous.map((notification) =>
                    notification._id === notificationId
                        ? { ...notification, isRead: true }
                        : notification
                )
            );

        } catch (error) {
            console.error('Failed to mark notification as read:', error);
        }
    };

    // Mark all notifications as read
    const handleMarkAllRead = async () => {
        try {
            await markAllNotificationsRead();

            setNotifications((previous) =>
                previous.map((notification) => ({
                    ...notification,
                    isRead: true
                }))
            );

        } catch (error) {
            console.error('Failed to mark all notifications as read:', error);
        }
    };

    return (
       <nav className="relative z-50 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:flex-nowrap sm:px-8 sm:py-4">

            <h2 className="text-xl font-bold text-indigo-600">
                📄 CollabDocs
            </h2>

           <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end sm:gap-4">

                {/* Notification Bell */}
                <div className="relative" ref={notificationRef}>

                    <button
                        onClick={() =>
                            setShowNotifications(!showNotifications)
                        }
                        className="relative rounded-full p-2 text-slate-600 transition hover:bg-slate-100"
                        title="Notifications"
                    >
                        <span className="text-xl">🔔</span>

                        {unreadCount > 0 && (
                            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-xs font-bold text-white">
                                {unreadCount > 99 ? '99+' : unreadCount}
                            </span>
                        )}
                    </button>

                    {/* Notification Dropdown */}
                    {showNotifications && (
                       <div className="absolute right-0 top-12 z-50 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white shadow-xl sm:w-96">

                            <div className="flex items-center justify-between border-b border-slate-200 p-4">

                                <h3 className="font-semibold text-slate-800">
                                    Notifications
                                </h3>

                                {unreadCount > 0 && (
                                    <button
                                        onClick={handleMarkAllRead}
                                        className="text-xs font-medium text-indigo-600 hover:underline"
                                    >
                                        Mark all as read
                                    </button>
                                )}

                            </div>

                            <div className="max-h-96 overflow-y-auto">

                                {notificationError && (
                                    <p className="p-4 text-sm text-red-600">
                                        {notificationError}
                                    </p>
                                )}

                                {notifications.length === 0 ? (
                                    <p className="p-6 text-center text-sm text-slate-500">
                                        No notifications yet.
                                    </p>
                                ) : (
                                    notifications.map((notification) => (
                                        <div
                                            key={notification._id}
                                            className={`border-b border-slate-100 p-4 ${
                                                notification.isRead
                                                    ? 'bg-white'
                                                    : 'bg-indigo-50'
                                            }`}
                                        >

                                            <p className="text-sm font-medium text-slate-800">
                                                {notification.sender?.name || 'Someone'}
                                            </p>

                                            <p className="mt-1 text-sm text-slate-600">
                                                {notification.message}
                                            </p>

                                            <p className="mt-1 text-xs text-slate-400">
                                                {notification.document?.title || 'Document'}
                                                {' · '}
                                                {new Date(notification.createdAt).toLocaleString()}
                                            </p>

                                            {!notification.isRead && (
                                                <button
                                                    onClick={() =>
                                                        handleMarkRead(notification._id)
                                                    }
                                                    className="mt-2 text-xs font-semibold text-indigo-600 hover:underline"
                                                >
                                                    Mark as read
                                                </button>
                                            )}

                                        </div>
                                    ))
                                )}

                            </div>

                        </div>
                    )}

                </div>

                {/* User Information */}
               <div className="min-w-0 flex-1 text-right sm:flex-none">
    <p className="max-w-24 truncate text-xs font-semibold text-slate-800 sm:max-w-none sm:text-sm">
        {user?.name || "User"}
    </p>
    <p className="hidden text-xs text-slate-500 sm:block">
        {user?.email}
    </p>
</div>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-600 sm:h-10 sm:w-10">
                    {user?.name?.charAt(0).toUpperCase() || "U"}
                </div>

                <button
                    onClick={onLogout}
                   className="shrink-0 whitespace-nowrap rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-red-50 hover:text-red-600 sm:px-4 sm:text-sm"
                >
                    Logout
                </button>

            </div>
        </nav>
    );
}

export default Navbar;
