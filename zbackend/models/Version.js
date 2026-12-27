
import mongoose from 'mongoose';

const versionSchema = new mongoose.Schema(
    {
        document: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Document',
            required: true
        },

        title: {
            type: String,
            required: true,
            trim: true,
            minlength: [1, 'Version title cannot be empty.'],
            maxlength: [100, 'Version title cannot exceed 100 characters.']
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
            maxlength: [1000000, 'Version content cannot exceed 1 MB.']
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        }
    },
    {
        timestamps: true
    }
);


// Create Version model
const Version = mongoose.model('Version', versionSchema);

export default Version;
