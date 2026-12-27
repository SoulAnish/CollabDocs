
import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
            minlength: [1, 'Document title cannot be empty.'],
            maxlength: [100, 'Document title cannot exceed 100 characters.']
        },

        description: {
            type: String,
            default: '',
            trim: true,
            maxlength: [500, 'Description cannot exceed 500 characters.']
        },

        content: {
            type: String,
            default: '',
            maxlength: [1000000, 'Document content cannot exceed 1 MB.']
        },

        // User who created this document
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        }
    },
    {
        timestamps: true
    }
);


// Create Document model
const Document = mongoose.model('Document', documentSchema);

export default Document;
