
import express from 'express';

import authMiddleware from '../middleware/authMiddleware.js';
import Activity from '../models/Activity.js';
import Document from '../models/Document.js';
import DocumentPermission from '../models/DocumentPermission.js';

const router = express.Router();

router.use(authMiddleware);


// Validate MongoDB ObjectIds
const isValidId = (id) => {
    return typeof id === 'string' && /^[0-9a-fA-F]{24}$/.test(id);
};


// GET ACTIVITY HISTORY FOR A DOCUMENT
router.get('/:documentId', async (req, res) => {
    try {
        const { documentId } = req.params;

        // Validate document ID
        if (!isValidId(documentId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid document ID.'
            });
        }

        // Find document
        const document = await Document.findById(documentId);

        if (!document) {
            return res.status(404).json({
                success: false,
                message: 'Document not found.'
            });
        }

        // Check document ownership
        const isOwner =
            document.owner.toString() === req.userId.toString();

        // Check collaborator permission if not owner
        if (!isOwner) {
            const permission = await DocumentPermission.findOne({
                document: documentId,
                user: req.userId
            });

            if (!permission) {
                return res.status(403).json({
                    success: false,
                    message: 'You do not have access to this document.'
                });
            }
        }

        // Retrieve activity history
        const activities = await Activity.find({
            document: documentId
        })
            .populate('user', 'name email')
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: activities.length,
            activities
        });

    } catch (error) {
        console.error('Get activity history error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to retrieve activity history.'
        });
    }
});


export default router;
