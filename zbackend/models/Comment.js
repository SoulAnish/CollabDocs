
import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema(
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

        content: {
            type: String,
            required: true,
            trim: true,
            minlength: [1, 'Comment cannot be empty.'],
            maxlength: [5000, 'Comment cannot exceed 5000 characters.']
        },

        parentComment: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Comment',
            default: null
        },

        isResolved: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);


// Create Comment model
const Comment = mongoose.model('Comment', commentSchema);

export default Comment;
