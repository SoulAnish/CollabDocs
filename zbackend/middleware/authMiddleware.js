
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

const authMiddleware = (req, res, next) => {
    try {
        const secret = process.env.JWT_SECRET;

        if (!secret) {
            return res.status(500).json({
                success: false,
                message: 'Internal server configuration error.'
            });
        }

        const token = req.cookies?.collabdocs_token;

        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Authentication required.'
            });
        }

        const decoded = jwt.verify(token, secret, {
            algorithms: ['HS256']
        });

        if (
            typeof decoded !== 'object' ||
            !decoded.id ||
            typeof decoded.id !== 'string' ||
            !mongoose.isValidObjectId(decoded.id)
        ) {
            return res.status(401).json({
                success: false,
                message: 'Invalid authentication token.'
            });
        }

        req.userId = decoded.id;
        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: 'Invalid or expired authentication token.'
        });
    }
};

export default authMiddleware;
