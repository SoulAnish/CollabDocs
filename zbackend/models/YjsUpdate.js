
import mongoose from 'mongoose';

const YjsUpdateSchema = new mongoose.Schema(
    {
        documentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Document',
            required: true,
            index: true,
        },

        update: {
            type: Buffer,
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

const YjsUpdate = mongoose.model('YjsUpdate', YjsUpdateSchema);

export default YjsUpdate;
