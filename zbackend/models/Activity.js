
import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema(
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

        action: {
            type: String,
            enum: [
                'created',
                'edited',
                'deleted',
                'shared',
                'collaborator_added',
                'collaborator_removed',
                'role_updated',
                'comment_added',
                'version_saved',
                'version_restored'
            ],
            required: true
        },

        details: {
            type: String,
            default: '',
            trim: true,
            maxlength: [500, 'Activity details cannot exceed 500 characters.']
        }
    },
    {
        timestamps: true
    }
);


// Create Activity model
const Activity = mongoose.model('Activity', activitySchema);

export default Activity;
