
import express from 'express';
import mongoose from 'mongoose';

import authMiddleware from '../middleware/authMiddleware.js';

import Document from '../models/Document.js';
import DocumentPermission from '../models/DocumentPermission.js';
import Activity from '../models/Activity.js';
import Comment from '../models/Comment.js';
import Version from '../models/Version.js';
import Notification from '../models/Notification.js';
import YjsUpdate from '../models/YjsUpdate.js';
import YjsSnapshot from '../models/YjsSnapshot.js';

const router = express.Router();

// Protect all document routes
router.use(authMiddleware);


// Validate MongoDB document IDs
router.param('id', (req, res, next, id) => {
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid document ID.'
        });
    }

    next();
});


// 1. CREATE a document
router.post('/', async (req, res) => {
    try {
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

        const { title, description } = req.body;

        // Reject unexpected fields
const allowedFields = ['title', 'description'];

const hasUnauthorizedField = Object.keys(req.body).some(
    field => !allowedFields.includes(field)
);

if (hasUnauthorizedField) {
    return res.status(400).json({
        success: false,
        message: 'Invalid document creation fields.'
    });
}

        // Validate title
        if (
            typeof title !== 'string' ||
            !title.trim() ||
            title.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: 'Title is required and must not exceed 100 characters.'
            });
        }

        // Validate description
        if (
            description !== undefined &&
            (typeof description !== 'string' || description.length > 500)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Description must be text and cannot exceed 500 characters.'
            });
        }

        const document = await Document.create({
            title: title.trim(),
            description,
            owner: req.userId
        });

        // Record document creation activity
        await Activity.create({
            document: document._id,
            user: req.userId,
            action: 'created',
            details: 'Created the document'
        }).catch((activityError) => {
            console.error('Failed to record activity:', activityError);
        });

        res.status(201).json({
            success: true,
            message: 'Document created successfully',
            document
        });

    } catch (error) {
        console.error('Create document error:', error);

        if (error.name === 'ValidationError') {
            return res.status(400).json({
                success: false,
                message: 'Invalid document data.'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Failed to create document.'
        });
    }
});


// 2. GET all owned and shared documents separately
router.get('/', async (req, res) => {
    try {
        // A. Get documents created by the logged-in user
        const ownedDocuments = await Document.find({
            owner: req.userId
        }).sort({ updatedAt: -1 });

        // B. Get documents shared with the logged-in user
        const permissions = await DocumentPermission.find({
            user: req.userId
        }).populate({
            path: 'document',
            populate: {
                path: 'owner',
                select: 'name email'
            }
        });

        // C. Attach the user's role to each shared document
        const sharedDocuments = permissions
            .filter(permission => permission.document)
            .map(permission => ({
                ...permission.document.toObject(),
                role: permission.role,
                isOwner: false
            }));

        // D. Mark owned documents
        const formattedOwnedDocuments = ownedDocuments.map(document => ({
            ...document.toObject(),
            role: 'owner',
            isOwner: true
        }));

        // E. Combine both lists for backward compatibility
        const documents = [
            ...formattedOwnedDocuments,
            ...sharedDocuments
        ].sort((a, b) =>
            new Date(b.updatedAt) - new Date(a.updatedAt)
        );

        res.status(200).json({
            success: true,
            count: documents.length,
            ownedDocuments: formattedOwnedDocuments,
            sharedDocuments,
            documents
        });

    } catch (error) {
        console.error('Get documents error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to retrieve documents.'
        });
    }
});


// 3. GET a single document
router.get('/:id', async (req, res) => {
    try {
        const document = await Document.findById(req.params.id);

        if (!document) {
            return res.status(404).json({
                success: false,
                message: 'Document not found'
            });
        }

        // Check whether logged-in user is the owner
        const isOwner = document.owner.toString() === req.userId;

        // Check whether user has shared access
        const permission = await DocumentPermission.findOne({
            document: document._id,
            user: req.userId
        });

        if (!isOwner && !permission) {
            return res.status(403).json({
                success: false,
                message: 'You do not have access to this document.'
            });
        }

        res.status(200).json({
            success: true,
            document,
            role: isOwner ? 'owner' : permission.role
        });

    } catch (error) {
        console.error('Get document error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to retrieve document.'
        });
    }
});


// 4. UPDATE a document (Owner and Editor only)
router.put('/:id', async (req, res) => {
    try {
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

        // 1. Find the document
        const document = await Document.findById(req.params.id);

        if (!document) {
            return res.status(404).json({
                success: false,
                message: 'Document not found.'
            });
        }

        // 2. Check whether the logged-in user owns it
        const isOwner =
            document.owner.toString() === req.userId.toString();

        let updateData = {};

        if (isOwner) {

            // Owner can update all three fields
            const { title, description, content } = req.body;

            // Reject unexpected fields
            const allowedFields = ['title', 'description', 'content'];

            const hasUnauthorizedField = Object.keys(req.body).some(
                field => !allowedFields.includes(field)
            );

            if (hasUnauthorizedField) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid document update fields.'
                });
            }

            // Validate title
            if (title !== undefined) {
                if (
                    typeof title !== 'string' ||
                    !title.trim() ||
                    title.trim().length > 100
                ) {
                    return res.status(400).json({
                        success: false,
                        message: 'Title must be valid text and cannot exceed 100 characters.'
                    });
                }

                updateData.title = title.trim();
            }

            // Validate description
            if (description !== undefined) {
                if (
                    typeof description !== 'string' ||
                    description.length > 500
                ) {
                    return res.status(400).json({
                        success: false,
                        message: 'Description must be text and cannot exceed 500 characters.'
                    });
                }

                updateData.description = description;
            }

            // Validate content
            if (content !== undefined) {
                if (
                    typeof content !== 'string' ||
                    content.length > 1000000
                ) {
                    return res.status(400).json({
                        success: false,
                        message: 'Document content must be text and cannot exceed 1 MB.'
                    });
                }

                updateData.content = content;
            }

        } else {

            // 3. Check collaborator permission
            const permission = await DocumentPermission.findOne({
                document: document._id,
                user: req.userId
            });

            if (!permission) {
                return res.status(403).json({
                    success: false,
                    message: 'You do not have permission to edit this document.'
                });
            }

           if (permission.role !== 'editor') {
    return res.status(403).json({
        success: false,
        message: 'You do not have permission to edit this document.'
    });
}

            // 4. Editors can update content only
            const allowedFields = ['content'];

            const requestedFields = Object.keys(req.body);

            const hasUnauthorizedField = requestedFields.some(
                field => !allowedFields.includes(field)
            );

            if (hasUnauthorizedField) {
                return res.status(403).json({
                    success: false,
                    message: 'Editors can only modify document content.'
                });
            }

            if (req.body.content !== undefined) {

                if (
                    typeof req.body.content !== 'string' ||
                    req.body.content.length > 1000000
                ) {
                    return res.status(400).json({
                        success: false,
                        message: 'Document content must be text and cannot exceed 1 MB.'
                    });
                }

                updateData.content = req.body.content;
            }
        }

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No valid fields provided for update.'
            });
        }

        // 5. Update the document
        const updatedDocument = await Document.findByIdAndUpdate(
            document._id,
            { $set: updateData },
            {
                returnDocument: 'after',
                runValidators: true
            }
        );

        // Record document update activity
        await Activity.create({
            document: document._id,
            user: req.userId,
            action: 'edited',
            details: 'Updated the document'
        }).catch((activityError) => {
            console.error('Failed to record activity:', activityError);
        });

        res.status(200).json({
            success: true,
            message: 'Document updated successfully.',
            document: updatedDocument
        });

    } catch (error) {
        console.error('Update document error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to update document.'
        });
    }
});


// 5. DELETE a document and all related data (Owner only)
router.delete('/:id', async (req, res) => {
    const session = await mongoose.startSession();

    try {
        let deletedDocument = null;

        await session.withTransaction(async () => {

            // 1. Delete the document (owner only)
            deletedDocument = await Document.findOneAndDelete({
                _id: req.params.id,
                owner: req.userId
            }).session(session);

            if (!deletedDocument) {
                return;
            }

            const documentId = deletedDocument._id;

            // 2. Delete all related records sequentially
            await DocumentPermission.deleteMany(
                { document: documentId },
                { session }
            );

            await Comment.deleteMany(
                { document: documentId },
                { session }
            );

            await Version.deleteMany(
                { document: documentId },
                { session }
            );

            await Activity.deleteMany(
                { document: documentId },
                { session }
            );

            await Notification.deleteMany(
                { document: documentId },
                { session }
            );

            await YjsUpdate.deleteMany(
                { documentId },
                { session }
            );

            await YjsSnapshot.deleteMany(
                { documentId },
                { session }
            );
        });

        if (!deletedDocument) {
            return res.status(404).json({
                success: false,
                message: 'Document not found or you are not the owner.'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Document and all related data deleted successfully.'
        });

    } catch (error) {
        console.error('Delete document error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to delete document and related data.'
        });

    } finally {
        await session.endSession();
    }
});

export default router;
