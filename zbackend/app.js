import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import documentRoutes from './routes/documentRoutes.js';
import permissionRoutes from './routes/permissionRoutes.js';
import authRoutes from './routes/authRoutes.js';
import commentRoutes from './routes/commentRoutes.js';
import versionRoutes from './routes/versionRoutes.js';
import activityRoutes from './routes/activityRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';

dotenv.config();

const app = express();

app.set('trust proxy', 1);

// Resolve frontend production build directory
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const frontendDistPath = path.resolve(
    __dirname,
    '../frontend/dist'
);

app.use(cookieParser());

app.use(helmet());

app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true
}));

app.use(express.json({ limit: '1mb' }));

// API routes
app.use('/api/documents', documentRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/permissions', permissionRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/versions', versionRoutes);
app.use('/api/activities', activityRoutes);
app.use('/api/notifications', notificationRoutes);

// Return JSON for unknown API routes
app.use('/api', (req, res) => {
    res.status(404).json({
        success: false,
        message: 'API route not found.'
    });
});

// Production frontend
if (
    process.env.NODE_ENV === 'production' ||
    (
        process.env.NODE_ENV !== 'test' &&
        process.env.SERVE_FRONTEND === 'true'
    )
) {

    // Serve React static files
    app.use(express.static(frontendDistPath));

    // React application fallback
    app.get('/{*splat}', (req, res, next) => {
        res.sendFile(
            path.join(frontendDistPath, 'index.html'),
            (error) => {
                if (error) next(error);
            }
        );
    });

} else {

    // Local development welcome route
    app.get('/', (req, res) => {
        res.send('Welcome to CollabDocs Backend!');
    });

    // Development 404 handler
    app.use((req, res) => {
        res.status(404).json({
            success: false,
            message: 'API route not found.'
        });
    });
}

// Global error handler
app.use((err, req, res, next) => {
    console.error('Server Error:', err.message);

    res.status(err.status || 500).json({
        success: false,
        message: err.status
            ? err.message
            : 'Internal server error.'
    });
});

export default app;