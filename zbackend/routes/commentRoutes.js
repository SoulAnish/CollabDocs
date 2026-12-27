
import express from 'express';
import mongoose from 'mongoose';

import authMiddleware from '../middleware/authMiddleware.js';
import Document from '../models/Document.js';
import DocumentPermission from '../models/DocumentPermission.js';
import Comment from '../models/Comment.js';
import Activity from '../models/Activity.js';
import Notification from '../models/Notification.js';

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


// 1. GET ALL COMMENTS FOR A DOCUMENT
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

        // Fetch comments
        const comments = await Comment.find({
            document: documentId
        })
            .populate('user', 'name email')
            .sort({ createdAt: 1 });

        res.status(200).json({
            success: true,
            count: comments.length,
            comments
        });

    } catch (error) {
        console.error('Get comments error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to retrieve comments.'
        });
    }
});


// 2. CREATE A COMMENT OR REPLY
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

        const { content, parentComment } = req.body;

        // Validate comment content
        if (
            typeof content !== 'string' ||
            !content.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: 'Comment content cannot be empty.'
            });
        }

        if (content.trim().length > 5000) {
            return res.status(400).json({
                success: false,
                message: 'Comment cannot exceed 5000 characters.'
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

        // Validate optional parent comment ID
        let parentCommentDoc = null;

        if (
            parentComment !== undefined &&
            parentComment !== null &&
            parentComment !== ''
        ) {
            if (!isValidId(parentComment)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid parent comment ID.'
                });
            }

            // Parent comment must belong to this document
            parentCommentDoc = await Comment.findOne({
                _id: parentComment,
                document: documentId
            });

            if (!parentCommentDoc) {
                return res.status(404).json({
                    success: false,
                    message: 'Parent comment not found.'
                });
            }
        }

        // Create comment or reply
        const comment = await Comment.create({
            document: documentId,
            user: req.userId,
            content: content.trim(),
            parentComment: parentCommentDoc
                ? parentCommentDoc._id
                : null
        });

        // Record comment activity
        await Activity.create({
            document: documentId,
            user: req.userId,
            action: 'comment_added',
            details: parentCommentDoc
                ? 'Replied to a comment'
                : 'Added a new comment'
        }).catch((error) => {
            console.error(
                'Failed to record comment activity:',
                error
            );
        });

        // CREATE NOTIFICATIONS
        try {
            if (parentCommentDoc) {

                // Notify the original comment author
                const recipientId =
                    parentCommentDoc.user.toString();

                // Do not notify users about their own replies
                if (recipientId !== req.userId.toString()) {
                    await Notification.create({
                        recipient: parentCommentDoc.user,
                        sender: req.userId,
                        document: documentId,
                        type: 'comment_reply',
                        message: 'Someone replied to your comment.'
                    });
                }

            } else {

                // Notify document owner and collaborators
                const recipients = new Set();

                recipients.add(
                    access.document.owner.toString()
                );

                const collaborators = await DocumentPermission.find({
                    document: documentId
                });

                collaborators.forEach((collaborator) => {
                    recipients.add(
                        collaborator.user.toString()
                    );
                });

                // Do not notify the person who wrote the comment
                recipients.delete(req.userId.toString());

                const notifications = Array.from(recipients).map(
                    (recipientId) => ({
                        recipient: recipientId,
                        sender: req.userId,
                        document: documentId,
                        type: 'new_comment',
                        message: 'Someone added a new comment to a shared document.'
                    })
                );

                if (notifications.length > 0) {
                    await Notification.insertMany(notifications);
                }
            }

        } catch (notificationError) {
            console.error(
                'Failed to create comment notification:',
                notificationError
            );
        }

        // Return populated comment
        const populatedComment = await Comment.findById(comment._id)
            .populate('user', 'name email');

        res.status(201).json({
            success: true,
            message: 'Comment created successfully.',
            comment: populatedComment
        });

    } catch (error) {
        console.error('Create comment error:', error);

        if (error.name === 'ValidationError') {
            return res.status(400).json({
                success: false,
                message: 'Invalid comment data.'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Failed to create comment.'
        });
    }
});


// 3. RESOLVE OR REOPEN A COMMENT
router.patch('/:documentId/:commentId/resolve', async (req, res) => {
    try {
        const { documentId, commentId } = req.params;

        // Validate IDs
        if (
            !isValidId(documentId) ||
            !isValidId(commentId)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid document or comment ID.'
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

        // Find comment belonging to this document
        const comment = await Comment.findOne({
            _id: commentId,
            document: documentId
        });

        if (!comment) {
            return res.status(404).json({
                success: false,
                message: 'Comment not found.'
            });
        }

        // Only top-level comments can be resolved
        if (comment.parentComment) {
            return res.status(400).json({
                success: false,
                message: 'Only main comments can be resolved.'
            });
        }

        // Check authorization
        const isOwner =
            access.document.owner.toString() ===
            req.userId.toString();

        const isCommentAuthor =
            comment.user.toString() ===
            req.userId.toString();

        if (!isOwner && !isCommentAuthor) {
            return res.status(403).json({
                success: false,
                message: 'Only the document owner or comment author can resolve this discussion.'
            });
        }

        // Toggle resolved status
        comment.isResolved = !comment.isResolved;

        await comment.save();

        res.status(200).json({
            success: true,
            message: comment.isResolved
                ? 'Comment resolved successfully.'
                : 'Comment reopened successfully.',
            comment
        });

    } catch (error) {
        console.error('Resolve comment error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to update comment status.'
        });
    }
});


export default router;
