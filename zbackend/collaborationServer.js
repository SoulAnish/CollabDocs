import jwt from 'jsonwebtoken';
import { WebSocketServer } from 'ws';

import { setupRoleAwareWSConnection } from './collaborationConnection.js';
import Document from './models/Document.js';
import DocumentPermission from './models/DocumentPermission.js';

// Validate MongoDB ObjectIds
const isValidId = (id) => {
    return typeof id === 'string' &&
        /^[0-9a-fA-F]{24}$/.test(id);
};

// Attach WebSocket functionality to the existing HTTP server
export function attachCollaborationServer(server) {

    const wss = new WebSocketServer({
        noServer: true
    });

    // Allow one or more frontend origins
    const allowedOrigins = new Set(
        (
            process.env.CLIENT_URLS ||
            process.env.CLIENT_URL ||
            'http://localhost:5173'
        )
            .split(',')
            .map(origin => origin.trim())
            .filter(Boolean)
    );

    // Authenticate and authorize WebSocket connections
    async function authenticateConnection(request) {

        if (!process.env.JWT_SECRET) {
            throw new Error('Server authentication configuration error.');
        }

        if (!request.url) {
            throw new Error('Invalid WebSocket request.');
        }

        // Validate browser origin
        if (!allowedOrigins.has(request.headers.origin)) {
            throw new Error('Unauthorized WebSocket origin.');
        }

        // Extract document ID
        const url = new URL(request.url, 'http://localhost');

        let documentId;

        try {
            documentId = decodeURIComponent(
                url.pathname.slice(1)
            );
        } catch {
            throw new Error('Invalid document URL.');
        }

        // Read JWT from HTTP-only cookie
        const cookieHeader = request.headers.cookie || '';

        const token = cookieHeader
            .split(';')
            .map(cookie => cookie.trim())
            .find(cookie =>
                cookie.startsWith('collabdocs_token=')
            )
            ?.slice('collabdocs_token='.length);

        if (!token || !documentId) {
            throw new Error('Missing authentication information.');
        }

        // Validate document ID
        if (!isValidId(documentId)) {
            throw new Error('Invalid document ID.');
        }

        // Verify JWT
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            {
                algorithms: ['HS256']
            }
        );

        if (
            !decoded ||
            typeof decoded !== 'object' ||
            !isValidId(decoded.id)
        ) {
            throw new Error('Invalid authentication token.');
        }

        // Find requested document
        const document = await Document.findById(documentId);

        if (!document) {
            throw new Error('Document not found.');
        }

        // Check document ownership
        const isOwner =
            document.owner?.toString() === decoded.id;

        if (isOwner) {
            return {
                documentId,
                userId: decoded.id,
                role: 'owner'
            };
        }

        // Check collaborator permission
        const permission = await DocumentPermission.findOne({
            document: documentId,
            user: decoded.id
        });

        if (!permission) {
            throw new Error('You do not have access to this document.');
        }

        return {
            documentId,
            userId: decoded.id,
            role: permission.role
        };
    }

    // Handle WebSocket upgrades
    server.on('upgrade', async (request, socket, head) => {

        try {
            const access = await authenticateConnection(request);

            // Attach authenticated information
            request.documentId = access.documentId;
            request.userId = access.userId;
            request.userRole = access.role;

            console.log(
                `Authorized ${access.role} connection for document ${access.documentId}`
            );

            wss.handleUpgrade(
                request,
                socket,
                head,
                (connection) => {
                    wss.emit('connection', connection, request);
                }
            );

        } catch (error) {
            console.error(
                'WebSocket authentication failed:',
                error.message
            );

            if (!socket.destroyed) {
                socket.write(
                    'HTTP/1.1 401 Unauthorized\r\n' +
                    'Connection: close\r\n' +
                    '\r\n'
                );

                socket.destroy();
            }
        }
    });

    // Connect authorized users to Yjs
    wss.on('connection', (connection, request) => {

        try {
            setupRoleAwareWSConnection(connection, request, {
                docName: request.documentId,
                userId: request.userId,
                role: request.userRole
            });

        } catch (error) {
            console.error(
                'WebSocket connection setup failed:',
                error.message
            );

            connection.close(1011, 'Connection setup failed.');
        }
    });

    console.log('Yjs WebSocket handler attached.');

    return wss;
}