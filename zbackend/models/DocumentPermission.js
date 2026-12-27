
import mongoose from 'mongoose';

const documentPermissionSchema = new mongoose.Schema(
    {
        document: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Document',
            required: true
        },

        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },

        role: {
            type: String,
            enum: ['editor', 'viewer'],
            default: 'viewer',
            required: true
        },

        grantedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        }
    },
    {
        timestamps: true
    }
);


// Prevent duplicate permissions for the same user and document
documentPermissionSchema.index(
    { document: 1, user: 1 },
    { unique: true }
);


// Create DocumentPermission model
const DocumentPermission = mongoose.model(
    'DocumentPermission',
    documentPermissionSchema
);

export default DocumentPermission;
