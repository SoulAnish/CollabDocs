
import express from 'express';
import mongoose from 'mongoose';

import Document from '../models/Document.js';
import User from '../models/user.js';
import DocumentPermission from '../models/DocumentPermission.js';
import Activity from '../models/Activity.js';
import Notification from '../models/Notification.js';
import authMiddleware from '../middleware/authMiddleware.js';

const router = express.Router();

// Protect all sharing routes
router.use(authMiddleware);


// Validate MongoDB ObjectIds
const isValidId = (id) => {
    return typeof id === 'string' && /^[0-9a-fA-F]{24}$/.test(id);
};


// Validate email addresses
const isValidEmail = (email) => {
    return (
        typeof email === 'string' &&
        email.length <= 254 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    );
};


// 1. SHARE DOCUMENT WITH A USER
router.post('/:documentId/share', async (req, res) => {
    try {
        const { documentId } = req.params;

        // Validate request body
        if (
            !req.body ||
            typeof req.body !== 'object' ||
            Array.isArray(req.body)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid request body.'
            });
        }

        const { email, role } = req.body;

        const allowedFields = ['email', 'role'];

if (Object.keys(req.body).some(field => !allowedFields.includes(field))) {
    return res.status(400).json({
        success: false,
        message: 'Invalid sharing request fields.'
    });
}

        // Validate document ID
        if (!isValidId(documentId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid document ID.'
            });
        }

        // Validate email and role
        if (
            !isValidEmail(email) ||
            !['editor', 'viewer'].includes(role)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Valid email and role are required.'
            });
        }

        // Only the owner can share the document
        const document = await Document.findOne({
            _id: documentId,
            owner: req.userId
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: 'Document not found or access denied.'
            });
        }

        // Find the invited user
        const invitedUser = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (!invitedUser) {
            return res.status(404).json({
                success: false,
                message: 'No registered user found with this email.'
            });
        }

        // Prevent sharing with the owner
        if (invitedUser._id.toString() === req.userId.toString()) {
            return res.status(400).json({
                success: false,
                message: 'You are already the document owner.'
            });
        }

        // Create permission or update existing permission
        const permission = await DocumentPermission.findOneAndUpdate(
            {
                document: documentId,
                user: invitedUser._id
            },
            {
                $set: {
                    role,
                    grantedBy: req.userId
                }
            },
            {
                new: true,
                upsert: true,
                runValidators: true,
                setDefaultsOnInsert: true
            }
        );

        // Record sharing activity
        await Activity.create({
            document: documentId,
            user: req.userId,
            action: 'shared',
            details: `Shared the document with ${invitedUser.name} as ${role}`
        }).catch((error) => {
            console.error('Failed to record sharing activity:', error);
        });

        // Notify the invited user
        await Notification.create({
            recipient: invitedUser._id,
            sender: req.userId,
            document: documentId,
            type: 'document_shared',
            message: `You were invited to collaborate on a document as ${role}.`
        }).catch((error) => {
            console.error('Failed to create sharing notification:', error);
        });

        res.status(200).json({
            success: true,
            message: 'Document shared successfully.',
            permission
        });

    } catch (error) {
        console.error('Share document error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to share document.'
        });
    }
});


// 2. GET ALL COLLABORATORS
router.get('/:documentId/collaborators', async (req, res) => {
    try {
        const { documentId } = req.params;

        // Validate document ID
        if (!isValidId(documentId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid document ID.'
            });
        }

        // Only the owner can view the collaborator list
        const document = await Document.findOne({
            _id: documentId,
            owner: req.userId
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: 'Document not found or access denied.'
            });
        }

        const collaborators = await DocumentPermission.find({
            document: documentId
        })
            .populate('user', 'name email')
            .select('user role createdAt');

        res.status(200).json({
            success: true,
            collaborators
        });

    } catch (error) {
        console.error('Get collaborators error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to fetch collaborators.'
        });
    }
});


// 3. CHANGE COLLABORATOR ROLE
router.patch('/:documentId/permissions/:userId', async (req, res) => {
    try {
        const { documentId, userId } = req.params;

        // Validate request body
        if (
            !req.body ||
            typeof req.body !== 'object' ||
            Array.isArray(req.body)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid request body.'
            });
        }

        const { role } = req.body;

        if (Object.keys(req.body).some(field => field !== 'role')) {
    return res.status(400).json({
        success: false,
        message: 'Invalid permission update fields.'
    });
}

        // Validate IDs
        if (!isValidId(documentId) || !isValidId(userId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid document or user ID.'
            });
        }

        // Validate role
        if (!['editor', 'viewer'].includes(role)) {
            return res.status(400).json({
                success: false,
                message: 'Role must be editor or viewer.'
            });
        }

        // Only the owner can change collaborator roles
        const document = await Document.findOne({
            _id: documentId,
            owner: req.userId
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: 'Document not found or access denied.'
            });
        }

        // Prevent changing the owner's permission
        if (userId === req.userId.toString()) {
            return res.status(400).json({
                success: false,
                message: 'You cannot change the document owner role.'
            });
        }

        const permission = await DocumentPermission.findOneAndUpdate(
            {
                document: documentId,
                user: userId
            },
            {
                $set: { role }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!permission) {
            return res.status(404).json({
                success: false,
                message: 'Collaborator not found.'
            });
        }

        // Record the actual role change
        await Activity.create({
            document: documentId,
            user: req.userId,
            action: 'role_updated',
            details: `Changed a collaborator's role to ${role}`
        }).catch((error) => {
            console.error('Failed to record role update activity:', error);
        });

        // Notify the collaborator
        await Notification.create({
            recipient: userId,
            sender: req.userId,
            document: documentId,
            type: 'role_updated',
            message: `Your document access role has been changed to ${role}.`
        }).catch((error) => {
            console.error('Failed to create role update notification:', error);
        });

        res.status(200).json({
            success: true,
            message: 'Permission updated successfully.',
            permission
        });

    } catch (error) {
        console.error('Update permission error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to update permission.'
        });
    }
});


// 4. REMOVE COLLABORATOR ACCESS
router.delete('/:documentId/permissions/:userId', async (req, res) => {
    try {
        const { documentId, userId } = req.params;

        // Validate IDs
        if (!isValidId(documentId) || !isValidId(userId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid document or user ID.'
            });
        }

        // Only the owner can remove collaborators
        const document = await Document.findOne({
            _id: documentId,
            owner: req.userId
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: 'Document not found or access denied.'
            });
        }

        // Prevent removing the owner
        if (userId === req.userId.toString()) {
            return res.status(400).json({
                success: false,
                message: 'You cannot remove the document owner.'
            });
        }

        // Remove collaborator permission first
        const permission = await DocumentPermission.findOneAndDelete({
            document: documentId,
            user: userId
        });

        if (!permission) {
            return res.status(404).json({
                success: false,
                message: 'Collaborator not found.'
            });
        }

        // Record collaborator removal
        await Activity.create({
            document: documentId,
            user: req.userId,
            action: 'collaborator_removed',
            details: 'Removed a collaborator from the document'
        }).catch((error) => {
            console.error('Failed to record collaborator removal activity:', error);
        });

        // Notify the removed collaborator only after successful removal
        await Notification.create({
            recipient: userId,
            sender: req.userId,
            document: documentId,
            type: 'access_removed',
            message: 'Your access to this document has been removed.'
        }).catch((error) => {
            console.error('Failed to create access removal notification:', error);
        });

        res.status(200).json({
            success: true,
            message: 'Collaborator access revoked.'
        });

    } catch (error) {
        console.error('Remove collaborator error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to remove collaborator.'
        });
    }
});


export default router;
