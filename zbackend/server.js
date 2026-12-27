import http from 'http';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

import app from './app.js';
import { attachCollaborationServer } from './collaborationServer.js';

dotenv.config();

const PORT = Number(process.env.PORT) || 5000;

let server;
let wss;

async function startServer() {

    if (!process.env.MONGO_URI) {
        console.error('MONGO_URI is missing from environment variables.');
        process.exit(1);
    }

    try {

        // Connect to MongoDB
        await mongoose.connect(process.env.MONGO_URI);

        console.log('MongoDB connected successfully!');

        // Create one HTTP server for Express and WebSocket
        server = http.createServer(app);

        // Attach Yjs WebSocket to the same server
        wss = attachCollaborationServer(server);

        // Start the combined server
        server.listen(PORT, '0.0.0.0', () => {
            console.log(`CollabDocs server running on port ${PORT}`);
            console.log('Express API and Yjs WebSocket are ready.');
        });

    } catch (error) {
        console.error('Server startup failed:', error.message);
        process.exit(1);
    }
}

// Graceful shutdown
async function shutdown(signal) {

    console.log(`${signal} received. Shutting down...`);

    if (wss) {
        for (const client of wss.clients) {
            client.terminate();
        }
    }

    if (server) {

        server.close(async () => {

            try {
                await mongoose.disconnect();

                console.log('MongoDB connection closed.');

                process.exit(0);

            } catch (error) {
                console.error('Shutdown error:', error.message);
                process.exit(1);
            }
        });

    } else {
        await mongoose.disconnect();
        process.exit(0);
    }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// MongoDB connection events
mongoose.connection.on('disconnected', () => {
    console.log('MongoDB disconnected!');
});

mongoose.connection.on('error', (error) => {
    console.error('MongoDB connection error:', error.message);
});

startServer();