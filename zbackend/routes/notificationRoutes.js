
import express from 'express';

import authMiddleware from '../middleware/authMiddleware.js';
import Notification from '../models/Notification.js';

const router = express.Router();

router.use(authMiddleware);


// Validate MongoDB ObjectIds
const isValidId = (id) => {
    return typeof id === 'string' && /^[0-9a-fA-F]{24}$/.test(id);
};


// 1. GET ALL NOTIFICATIONS OF LOGGED-IN USER
router.get('/', async (req, res) => {
    try {
        const notifications = await Notification.find({
            recipient: req.userId
        })
            .populate('sender', 'name email')
            .populate('document', 'title')
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: notifications.length,
            notifications
        });

    } catch (error) {
        console.error('Fetch notifications error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to fetch notifications.'
        });
    }
});


// 2. MARK A NOTIFICATION AS READ
router.patch('/:id/read', async (req, res) => {
    try {
        const { id } = req.params;

        // Validate notification ID
        if (!isValidId(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid notification ID.'
            });
        }

        // Update only the logged-in user's notification
        const notification = await Notification.findOneAndUpdate(
            {
                _id: id,
                recipient: req.userId
            },
            {
                $set: { isRead: true }
            },
            {
                new: true,
                runValidators: true
            }
        )
            .populate('sender', 'name email')
            .populate('document', 'title');

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found.'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Notification marked as read.',
            notification
        });

    } catch (error) {
        console.error('Mark notification as read error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to update notification.'
        });
    }
});


// 3. MARK ALL NOTIFICATIONS AS READ
router.patch('/read-all', async (req, res) => {
    try {
        const result = await Notification.updateMany(
            {
                recipient: req.userId,
                isRead: false
            },
            {
                $set: { isRead: true }
            },
            {
                runValidators: true
            }
        );

        res.status(200).json({
            success: true,
            message: 'All notifications marked as read.',
            modifiedCount: result.modifiedCount
        });

    } catch (error) {
        console.error('Mark all notifications as read error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to update notifications.'
        });
    }
});


export default router;
