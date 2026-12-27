
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {rateLimit} from 'express-rate-limit';
import User from '../models/user.js';

const router = express.Router();

// Limit repeated login and registration attempts
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
        success: false,
        message: 'Too many authentication attempts. Please try again after 15 minutes.'
    }
});

// USER REGISTRATION
router.post('/register', authLimiter, async (req, res) => {

    try {

        // 1. Get user details from request body
        const { name, email, password } = req.body;

       // 2. Check whether all fields are provided
if (
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !name.trim() ||
    !email.trim() ||
    !password
) {
    return res.status(400).json({
        success: false,
        message: 'Please provide valid name, email and password.'
    });
}

// Validate name length
if (name.trim().length > 50) {
    return res.status(400).json({
        success: false,
        message: 'Name cannot exceed 50 characters.'
    });
}

        // 3. Validate email format
        const normalizedEmail = email.trim().toLowerCase();

        if (normalizedEmail.length > 254) {
    return res.status(400).json({
        success: false,
        message: 'Email address is too long.'
    });
}

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a valid email address.'
            });
        }

        // Validate password length
const passwordBytes = Buffer.byteLength(password, 'utf8');

if (password.length < 8 || passwordBytes > 72) {
    return res.status(400).json({
        success: false,
        message: 'Password must contain at least 8 characters and cannot exceed 72 bytes.'
    });
}

        // 5. Check if user already exists
        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'Email is already registered.'
            });
        }

        // 6. Hash the password
        const hashedPassword = await bcrypt.hash(password, 12);

        // 7. Create new user
        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword
        });

        // 8. Send success response
        res.status(201).json({
            success: true,
            message: 'User registered successfully!',
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {

        console.error('Registration error:', error);

        // Handle duplicate email index errors
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'Email is already registered.'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Server error during registration.'
        });

    }

});


// 2. LOGIN a user
router.post('/login', authLimiter, async (req, res) => {
    try {
        const { email, password } = req.body;

        
        // Validate login input
if (
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !email.trim() ||
    !password
) {
    return res.status(400).json({
        success: false,
        message: 'Please provide valid email and password.'
    });
}
        // Find user using email
        const user = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password.'
            });
        }

        // Compare entered password with hashed password
        const isPasswordCorrect = await bcrypt.compare(
            password,
            user.password
        );

        if (!isPasswordCorrect) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password.'
            });
        }

        
        // Check JWT secret configuration
if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is missing from environment variables.');

    return res.status(500).json({
        success: false,
        message: 'Internal server configuration error.'
    });
}

// Generate JWT token
const token = jwt.sign(
    { id: user._id },
    process.env.JWT_SECRET,
    { expiresIn: '7d',
        algorithm: 'HS256'
     }
);

        // Set JWT in an HTTP-only cookie
res.cookie('collabdocs_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/'
});

// Send successful response without exposing the JWT
res.status(200).json({
    success: true,
    message: 'Login successful!',
    user: {
        id: user._id,
        name: user.name,
        email: user.email
    }
});

    } catch (error) {
        console.error('Login error:', error);

        res.status(500).json({
            success: false,
            message: 'Server error during login.'
        });
    }
});

// LOGOUT a user
router.post('/logout', (req, res) => {
    res.clearCookie('collabdocs_token', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/'
    });

    res.status(200).json({
        success: true,
        message: 'Logout successful.'
    });
});


export default router;
