
import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
    {
        recipient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },

        sender: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },

        document: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Document',
            required: true
        },

        type: {
            type: String,
            enum: [
                'document_shared',
                'role_updated',
                'access_removed',
                'new_comment',
                'comment_reply'
            ],
            required: true
        },

        message: {
            type: String,
            required: true,
            trim: true,
            minlength: [1, 'Notification message cannot be empty.'],
            maxlength: [500, 'Notification message cannot exceed 500 characters.']
        },

        isRead: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);


// Create Notification model
const Notification = mongoose.model(
    'Notification',
    notificationSchema
);

export default Notification;
