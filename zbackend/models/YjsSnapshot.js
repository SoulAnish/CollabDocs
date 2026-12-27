
import mongoose from 'mongoose';

const YjsSnapshotSchema = new mongoose.Schema(
    {
        documentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Document',
            required: true,
            index: true,
        },

        // Complete Yjs document state
        state: {
            type: Buffer,
            required: true,
        },

        // Yjs state vector at the time of the snapshot
        stateVector: {
            type: Buffer,
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

const YjsSnapshot = mongoose.model(
    'YjsSnapshot',
    YjsSnapshotSchema
);

export default YjsSnapshot;
