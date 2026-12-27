import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

export function createCollaborationProvider(documentId) {

    // Create a shared Yjs document
    const ydoc = new Y.Doc();

    // Use the configured WebSocket URL, or the current application host
    const wsUrl = import.meta.env.VITE_WS_URL ||
        `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`;

    // Connect using the HTTP-only authentication cookie
    const provider = new WebsocketProvider(
        wsUrl,
        documentId,
        ydoc
    );

    return {
        ydoc,
        provider
    };
}