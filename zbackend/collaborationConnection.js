
import * as Y from 'yjs';

import * as syncProtocol from 'y-protocols/sync';
import * as awarenessProtocol from 'y-protocols/awareness';

import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';

import { getYDoc } from '@y/websocket-server/utils';

import YjsUpdate from './models/YjsUpdate.js';
import YjsSnapshot from './models/YjsSnapshot.js';
import Document from './models/Document.js';
import DocumentPermission from './models/DocumentPermission.js';

const MESSAGE_SYNC = 0;
const MESSAGE_AWARENESS = 1;

const READY_STATE_OPEN = 1;

const RESTORE_ORIGIN = Symbol('restore-origin');

const SNAPSHOT_INTERVAL = 100;
const PERMISSION_CHECK_INTERVAL = 5000;

const initializationPromises = new Map();


// 1. INITIALIZE AND RESTORE DOCUMENT
async function initializeDocument(docName, doc) {

    if (initializationPromises.has(docName)) {
        return initializationPromises.get(docName);
    }

    const initialization = (async () => {

        const latestSnapshot = await YjsSnapshot.findOne({
            documentId: docName
        }).sort({ createdAt: -1, _id: -1 });

        if (latestSnapshot) {

            Y.applyUpdate(
                doc,
                latestSnapshot.state,
                RESTORE_ORIGIN
            );

            console.log(`Snapshot restored: ${docName}`);
        }

        const savedUpdates = await YjsUpdate.find({
            documentId: docName
        }).sort({ createdAt: 1, _id: 1 });

        for (const savedUpdate of savedUpdates) {

            Y.applyUpdate(
                doc,
                savedUpdate.update,
                RESTORE_ORIGIN
            );
        }

        console.log(
            `Restored ${savedUpdates.length} updates: ${docName}`
        );

        let persistenceQueue = Promise.resolve();
        let updatesSinceSnapshot = 0;

        doc.on('update', (update, origin) => {

            if (origin === RESTORE_ORIGIN) {
                return;
            }

            const updateBuffer = Buffer.from(update);

            persistenceQueue = persistenceQueue
                .then(async () => {

    // Check whether the document still exists
    const documentExists = await Document.exists({
        _id: docName
    });

    if (!documentExists) {

        console.log(
            `Document deleted. Skipping Yjs persistence: ${docName}`
        );

        return;
    }

    // Save individual update
    await YjsUpdate.create({
        documentId: docName,
        update: updateBuffer
    });

    updatesSinceSnapshot++;

    console.log(
        `Yjs update saved. Count: ${updatesSinceSnapshot}`
    );

    // Create snapshot after 100 updates
    if (updatesSinceSnapshot >= SNAPSHOT_INTERVAL) {

        console.log(
            `Starting snapshot cleanup: ${docName}`
        );

        const updatesToCleanup = await YjsUpdate
            .find({ documentId: docName })
            .select('_id')
            .lean();

        const updateIds = updatesToCleanup.map(
            (update) => update._id
        );

        const snapshotState = Y.encodeStateAsUpdate(doc);
        const stateVector = Y.encodeStateVector(doc);

        await YjsSnapshot.create({
            documentId: docName,
            state: Buffer.from(snapshotState),
            stateVector: Buffer.from(stateVector)
        });

        console.log(
            `Snapshot created: ${docName}`
        );

        if (updateIds.length > 0) {

            const cleanupResult = await YjsUpdate.deleteMany({
                documentId: docName,
                _id: { $in: updateIds }
            });

            console.log(
                `Cleaned up ${cleanupResult.deletedCount} old updates: ${docName}`
            );

        } else {

            console.log(
                `No old updates to clean: ${docName}`
            );
        }

        updatesSinceSnapshot = 0;
    }

})
                .catch((error) => {

                    console.error(
                        `Yjs persistence failed for ${docName}:`,
                        error.message
                    );
                });
        });

    })();

    initializationPromises.set(docName, initialization);

    try {

        await initialization;

    } catch (error) {

        initializationPromises.delete(docName);

        throw error;
    }
}


// 2. SEND MESSAGE
function send(doc, connection, message) {

    if (connection.readyState !== READY_STATE_OPEN) {
        return;
    }

    connection.send(message, {}, (error) => {

        if (error) {
            closeConnection(doc, connection);
        }
    });
}


// 3. CLOSE CONNECTION AND CLEAN AWARENESS
function closeConnection(doc, connection) {

    if (doc.conns.has(connection)) {

        const controlledIds = doc.conns.get(connection);

        doc.conns.delete(connection);

        if (controlledIds.size > 0) {

            awarenessProtocol.removeAwarenessStates(
                doc.awareness,
                Array.from(controlledIds),
                null
            );
        }
    }

    if (connection.readyState !== 3) {
        connection.close();
    }
}


// 4. TRACK AWARENESS CLIENT IDs
function trackAwarenessClients(
    awarenessUpdate,
    connection,
    doc
) {

    const decoder = decoding.createDecoder(awarenessUpdate);

    const clientsCount = decoding.readVarUint(decoder);

    const controlledIds = doc.conns.get(connection);

    if (!controlledIds) {
        return;
    }

    for (let i = 0; i < clientsCount; i++) {

        const clientId = decoding.readVarUint(decoder);

        decoding.readVarUint(decoder);
        decoding.readVarString(decoder);

        controlledIds.add(clientId);
    }
}


// 5. HANDLE INCOMING COLLABORATION MESSAGES
function handleMessage(connection, doc, message, role) {

    try {

        const decoder = decoding.createDecoder(
            new Uint8Array(message)
        );

        const messageType = decoding.readVarUint(decoder);

        switch (messageType) {

            case MESSAGE_SYNC: {

                if (role === 'viewer') {

                    const syncMessageType =
                        decoding.readVarUint(decoder);

                    if (
                        syncMessageType !==
                        syncProtocol.messageYjsSyncStep1
                    ) {
                        return;
                    }

                    const syncDecoder = decoding.createDecoder(
                        new Uint8Array(message)
                    );

                    decoding.readVarUint(syncDecoder);

                    const encoder = encoding.createEncoder();

                    encoding.writeVarUint(
                        encoder,
                        MESSAGE_SYNC
                    );

                    syncProtocol.readSyncMessage(
                        syncDecoder,
                        encoder,
                        doc,
                        connection
                    );

                    if (encoding.length(encoder) > 1) {

                        send(
                            doc,
                            connection,
                            encoding.toUint8Array(encoder)
                        );
                    }

                    return;
                }

                if (role !== 'owner' && role !== 'editor') {

                    connection.close(
                        1008,
                        'Invalid document role.'
                    );

                    return;
                }

                const encoder = encoding.createEncoder();

                encoding.writeVarUint(
                    encoder,
                    MESSAGE_SYNC
                );

                syncProtocol.readSyncMessage(
                    decoder,
                    encoder,
                    doc,
                    connection
                );

                if (encoding.length(encoder) > 1) {

                    send(
                        doc,
                        connection,
                        encoding.toUint8Array(encoder)
                    );
                }

                break;
            }


            case MESSAGE_AWARENESS: {

                const awarenessUpdate =
                    decoding.readVarUint8Array(decoder);

                trackAwarenessClients(
                    awarenessUpdate,
                    connection,
                    doc
                );

                awarenessProtocol.applyAwarenessUpdate(
                    doc.awareness,
                    awarenessUpdate,
                    connection
                );

                break;
            }


            default: {

                connection.close(
                    1002,
                    'Unknown collaboration message.'
                );

                break;
            }
        }

    } catch (error) {

        console.error(
            'Collaboration message error:',
            error.message
        );

        if (connection.readyState === READY_STATE_OPEN) {

            connection.close(
                1002,
                'Invalid collaboration message.'
            );
        }
    }
}


// 6. RECHECK DOCUMENT PERMISSION
async function getCurrentRole(docName, userId) {

    const document = await Document.findById(docName)
        .select('_id owner')
        .lean();

    // Document was deleted
    if (!document) {
        return null;
    }

    // Document owner always has owner access
    if (String(document.owner) === String(userId)) {
        return 'owner';
    }

    // Check current collaborator permission
    const permission = await DocumentPermission.findOne({
        document: docName,
        user: userId
    })
        .select('role')
        .lean();

    // Permission was revoked
    if (!permission) {
        return null;
    }

    if (!['editor', 'viewer'].includes(permission.role)) {
        return null;
    }

    return permission.role;
}


// 7. SETUP ROLE-AWARE YJS CONNECTION
export async function setupRoleAwareWSConnection(
    connection,
    request,
    { docName, userId, role }
) {

    let pingInterval;
    let permissionInterval;

    try {

        if (!['owner', 'editor', 'viewer'].includes(role)) {
            throw new Error('Invalid document role.');
        }

        if (!userId) {
            throw new Error('Missing authenticated user ID.');
        }

        connection.binaryType = 'arraybuffer';

        connection.on('error', (error) => {

            console.error(
                'WebSocket connection error:',
                error.message
            );
        });

        const doc = getYDoc(docName);

        if (!doc.conns || typeof doc.conns.set !== 'function') {
            throw new Error('Invalid Yjs document connection manager.');
        }

        await initializeDocument(docName, doc);

        if (connection.readyState !== READY_STATE_OPEN) {
            return;
        }

        // This role can change while the connection remains active
        let currentRole = role;

        // Register connection
        doc.conns.set(connection, new Set());


        // HANDLE INCOMING MESSAGES USING CURRENT ROLE
        connection.on('message', (message) => {

            handleMessage(
                connection,
                doc,
                message,
                currentRole
            );
        });


        // RECHECK PERMISSION EVERY 5 SECONDS
        let checkingPermission = false;

        permissionInterval = setInterval(async () => {

            if (
                checkingPermission ||
                !doc.conns.has(connection)
            ) {
                return;
            }

            checkingPermission = true;

            try {

                const updatedRole = await getCurrentRole(
                    docName,
                    userId
                );

                // Document deleted or access revoked
                if (!updatedRole) {

                    console.log(
                        `WebSocket access revoked: user ${userId}, document ${docName}`
                    );

                    closeConnection(doc, connection);

                    return;
                }

                // Apply role changes to this connection
                if (updatedRole !== currentRole) {

                    console.log(
                        `WebSocket role changed: ${currentRole} -> ${updatedRole}, document: ${docName}`
                    );

                    currentRole = updatedRole;
                }

            } catch (error) {

                console.error(
                    `Permission recheck failed for ${docName}:`,
                    error.message
                );

                // Fail closed if permission cannot be verified
                closeConnection(doc, connection);

            } finally {

                checkingPermission = false;
            }

        }, PERMISSION_CHECK_INTERVAL);


        // PING/PONG CONNECTION MONITORING
        let pongReceived = true;

        pingInterval = setInterval(() => {

            if (!pongReceived) {

                closeConnection(doc, connection);

                return;
            }

            if (doc.conns.has(connection)) {

                pongReceived = false;

                try {

                    connection.ping();

                } catch (error) {

                    console.error(
                        'WebSocket ping error:',
                        error.message
                    );

                    closeConnection(doc, connection);
                }
            }

        }, 30000);


        // HANDLE DISCONNECTION
        connection.on('close', () => {

            closeConnection(doc, connection);

            clearInterval(pingInterval);
            clearInterval(permissionInterval);
        });


        // HANDLE PONG RESPONSE
        connection.on('pong', () => {

            pongReceived = true;
        });


        // SEND INITIAL DOCUMENT SYNCHRONIZATION REQUEST
        const encoder = encoding.createEncoder();

        encoding.writeVarUint(
            encoder,
            MESSAGE_SYNC
        );

        syncProtocol.writeSyncStep1(
            encoder,
            doc
        );

        send(
            doc,
            connection,
            encoding.toUint8Array(encoder)
        );


        // SEND EXISTING AWARENESS INFORMATION
        const awarenessStates = doc.awareness.getStates();

        if (awarenessStates.size > 0) {

            const awarenessEncoder = encoding.createEncoder();

            encoding.writeVarUint(
                awarenessEncoder,
                MESSAGE_AWARENESS
            );

            encoding.writeVarUint8Array(
                awarenessEncoder,
                awarenessProtocol.encodeAwarenessUpdate(
                    doc.awareness,
                    Array.from(awarenessStates.keys())
                )
            );

            send(
                doc,
                connection,
                encoding.toUint8Array(awarenessEncoder)
            );
        }


        console.log(
            `Role-aware WebSocket connected: ${currentRole}, document: ${docName}`
        );

    } catch (error) {

        console.error(
            'Collaboration connection setup failed:',
            error.message
        );

        clearInterval(pingInterval);
        clearInterval(permissionInterval);

        if (connection.readyState !== 3) {

            connection.close(
                1011,
                'Connection setup failed.'
            );
        }
    }
}
