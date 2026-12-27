
import express from 'express';
import mongoose from 'mongoose';

import authMiddleware from '../middleware/authMiddleware.js';
import Document from '../models/Document.js';
import DocumentPermission from '../models/DocumentPermission.js';
import Version from '../models/Version.js';
import Activity from '../models/Activity.js';

const router = express.Router();

router.use(authMiddleware);


// Validate MongoDB ObjectIds
const isValidId = (id) => {
    return typeof id === 'string' && /^[0-9a-fA-F]{24}$/.test(id);
};


// Helper: Check document access
async function checkDocumentAccess(documentId, userId) {

    const document = await Document.findById(documentId);

    if (!document) {
        return {
            allowed: false,
            status: 404,
            message: 'Document not found.'
        };
    }

    const isOwner =
        document.owner.toString() === userId.toString();

    if (isOwner) {
        return {
            allowed: true,
            document,
            role: 'owner'
        };
    }

    const permission = await DocumentPermission.findOne({
        document: documentId,
        user: userId
    });

    if (!permission) {
        return {
            allowed: false,
            status: 403,
            message: 'You do not have access to this document.'
        };
    }

    return {
        allowed: true,
        document,
        role: permission.role
    };
}


// 1. GET DOCUMENT VERSION HISTORY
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

        // Check document access
        const access = await checkDocumentAccess(
            documentId,
            req.userId
        );

        if (!access.allowed) {
            return res.status(access.status).json({
                success: false,
                message: access.message
            });
        }

        // Fetch version history
        const versions = await Version.find({
            document: documentId
        })
            .populate('createdBy', 'name email')
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: versions.length,
            versions
        });

    } catch (error) {
        console.error('Get version history error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to retrieve version history.'
        });
    }
});


// 2. CREATE A DOCUMENT VERSION
router.post('/:documentId', async (req, res) => {
    try {
        const { documentId } = req.params;

        // Validate document ID
        if (!isValidId(documentId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid document ID.'
            });
        }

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

        // Reject unexpected fields
        const allowedFields = ['title', 'description', 'content'];

        const hasUnauthorizedField = Object.keys(req.body).some(
            field => !allowedFields.includes(field)
        );

        if (hasUnauthorizedField) {
            return res.status(400).json({
                success: false,
                message: 'Invalid version fields.'
            });
        }

        // Check document access
        const access = await checkDocumentAccess(
            documentId,
            req.userId
        );

        if (!access.allowed) {
            return res.status(access.status).json({
                success: false,
                message: access.message
            });
        }

        // Viewers cannot create versions
        if (access.role === 'viewer') {
            return res.status(403).json({
                success: false,
                message: 'Viewers cannot create versions.'
            });
        }

        const {
            title,
            description,
            content
        } = req.body;

        // Use current document values when fields are omitted
        const versionTitle = title ?? access.document.title;
        const versionDescription =
            description ?? access.document.description ?? '';
        const versionContent =
            content ?? access.document.content ?? '';

        // Validate title
        if (
            typeof versionTitle !== 'string' ||
            !versionTitle.trim() ||
            versionTitle.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: 'Version title is required and cannot exceed 100 characters.'
            });
        }

        // Validate description
        if (
            typeof versionDescription !== 'string' ||
            versionDescription.length > 500
        ) {
            return res.status(400).json({
                success: false,
                message: 'Version description must be text and cannot exceed 500 characters.'
            });
        }

        // Validate content
        if (
            typeof versionContent !== 'string' ||
            versionContent.length > 1000000
        ) {
            return res.status(400).json({
                success: false,
                message: 'Version content must be text and cannot exceed 1 MB.'
            });
        }

        // Create version snapshot
        const version = await Version.create({
            document: documentId,
            title: versionTitle.trim(),
            description: versionDescription,
            content: versionContent,
            createdBy: req.userId
        });

        // Record version creation activity
        await Activity.create({
            document: documentId,
            user: req.userId,
            action: 'version_saved',
            details: `Saved a new version: ${version.title}`
        }).catch((error) => {
            console.error(
                'Failed to record version activity:',
                error
            );
        });

        // Return populated version
        const populatedVersion = await Version.findById(
            version._id
        ).populate('createdBy', 'name email');

        res.status(201).json({
            success: true,
            message: 'Document version created successfully.',
            version: populatedVersion
        });

    } catch (error) {
        console.error('Create version error:', error);

        if (error.name === 'ValidationError') {
            return res.status(400).json({
                success: false,
                message: 'Invalid version data.'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Failed to create document version.'
        });
    }
});


// 3. RESTORE A PREVIOUS DOCUMENT VERSION
router.post('/:documentId/restore/:versionId', async (req, res) => {
    try {
        const { documentId, versionId } = req.params;

        // Validate IDs
        if (
            !isValidId(documentId) ||
            !isValidId(versionId)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid document or version ID.'
            });
        }

        // Check document access
        const access = await checkDocumentAccess(
            documentId,
            req.userId
        );

        if (!access.allowed) {
            return res.status(access.status).json({
                success: false,
                message: access.message
            });
        }

        // Viewers cannot restore versions
        if (access.role === 'viewer') {
            return res.status(403).json({
                success: false,
                message: 'Viewers cannot restore versions.'
            });
        }

        // Find version belonging to this exact document
        const version = await Version.findOne({
            _id: versionId,
            document: documentId
        });

        if (!version) {
            return res.status(404).json({
                success: false,
                message: 'Version not found.'
            });
        }

        // Validate saved version data
        if (
            typeof version.title !== 'string' ||
            !version.title.trim() ||
            typeof version.description !== 'string' ||
            typeof version.content !== 'string'
        ) {
            return res.status(400).json({
                success: false,
                message: 'This version contains invalid data and cannot be restored.'
            });
        }

        // Restore title and description in MongoDB
        const updatedDocument = await Document.findByIdAndUpdate(
            documentId,
            {
                $set: {
                    title: version.title,
                    description: version.description
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!updatedDocument) {
            return res.status(404).json({
                success: false,
                message: 'Document not found.'
            });
        }

        // Record restoration activity
        await Activity.create({
            document: documentId,
            user: req.userId,
            action: 'version_restored',
            details: `Restored document to version: ${version.title}`
        }).catch((error) => {
            console.error(
                'Failed to record restoration activity:',
                error
            );
        });

        // Return saved content for frontend Yjs restoration
        res.status(200).json({
            success: true,
            message: 'Version retrieved successfully for restoration.',
            version
        });

    } catch (error) {
        console.error('Restore version error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to restore document version.'
        });
    }
});


export default router;
