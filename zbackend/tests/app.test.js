
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import jwt from 'jsonwebtoken';
import app from '../app.js';

let mongoServer;

beforeAll(async () => {
    mongoServer = await MongoMemoryReplSet.create({
        replSet: { count: 1 }
    });

    await mongoose.connect(mongoServer.getUri());
}, 60000);

afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
});

const getUser = async (email = 'newuser@example.com') => {
    return mongoose.model('User').findOne({ email });
};

const createToken = (user) => {
    return jwt.sign(
        { id: user._id },
        process.env.JWT_SECRET,
        { expiresIn: '7d', algorithm: 'HS256' }
    );
};

describe('CollabDocs Backend', () => {

    // 1
    it('should return a welcome message', async () => {
        const response = await request(app).get('/');

        expect(response.status).toBe(200);
        expect(response.text).toBe('Welcome to CollabDocs Backend!');
    });

    // 2
    it('should return 404 for an unknown route', async () => {
        const response = await request(app).get('/api/unknown');

        expect(response.status).toBe(404);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe('API route not found.');
    });

    // 3
    it('should reject unauthenticated document requests', async () => {
        const response = await request(app).get('/api/documents');

        expect(response.status).toBe(401);
    });

    // 4
    it('should reject unauthenticated notification requests', async () => {
        const response = await request(app).get('/api/notifications');

        expect(response.status).toBe(401);
    });

    // 5
    it('should reject unauthenticated comment requests', async () => {
        const response = await request(app).get('/api/comments');

        expect(response.status).toBe(401);
    });

    // 6
    it('should reject unauthenticated version requests', async () => {
        const response = await request(app).get('/api/versions');

        expect(response.status).toBe(401);
    });

    // 7
    it('should reject unauthenticated permission requests', async () => {
        const response = await request(app).get('/api/permissions');

        expect(response.status).toBe(401);
    });

    // 8
    it('should reject unauthenticated activity requests', async () => {
        const response = await request(app).get('/api/activities');

        expect(response.status).toBe(401);
    });

    // 9
    it('should reject registration with missing fields', async () => {
        const response = await request(app)
            .post('/api/auth/register')
            .send({
                name: '',
                email: '',
                password: ''
            });

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
    });

    // 10
    it('should reject registration with an invalid email', async () => {
        const response = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Test User',
                email: 'invalid-email',
                password: 'password123'
            });

        expect(response.status).toBe(400);
        expect(response.body.message).toBe(
            'Please provide a valid email address.'
        );
    });

    // 11
    it('should reject registration with a short password', async () => {
        const response = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Test User',
                email: 'test@example.com',
                password: '1234567'
            });

        expect(response.status).toBe(400);
        expect(response.body.message).toBe(
            'Password must contain at least 8 characters and cannot exceed 72 bytes.'
        );
    });

    // 12
    it('should reject login with missing credentials', async () => {
        const response = await request(app)
            .post('/api/auth/login')
            .send({
                email: '',
                password: ''
            });

        expect(response.status).toBe(400);
        expect(response.body.message).toBe(
            'Please provide valid email and password.'
        );
    });

    // 13
    it('should reject login for a non-existing user', async () => {
        const response = await request(app)
            .post('/api/auth/login')
            .send({
                email: 'nonexistent-user-123@example.com',
                password: 'password123'
            });

        expect(response.status).toBe(401);
        expect(response.body.message).toBe(
            'Invalid email or password.'
        );
    });

    // 14
    it('should register a new user successfully', async () => {
        const response = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Test User',
                email: 'newuser@example.com',
                password: 'password123'
            });

        expect(response.status).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.message).toBe('User registered successfully!');
        expect(response.body.user.name).toBe('Test User');
        expect(response.body.user.email).toBe('newuser@example.com');
        expect(response.body.user.password).toBeUndefined();
    });

    // 15
    it('should reject registration with an already registered email', async () => {
        const response = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Another User',
                email: 'newuser@example.com',
                password: 'password123'
            });

        expect(response.status).toBe(409);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe('Email is already registered.');
    });

    // 16
    it('should login an existing user successfully', async () => {
        const response = await request(app)
            .post('/api/auth/login')
            .send({
                email: 'newuser@example.com',
                password: 'password123'
            });

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.message).toBe('Login successful!');
        expect(response.body.user.email).toBe('newuser@example.com');

        expect(response.body.token).toBeUndefined();

        const cookie = response.headers['set-cookie'][0];

        expect(cookie).toContain('collabdocs_token=');
        expect(cookie.toLowerCase()).toContain('httponly');
    });

    // 17
    it('should reject login with an incorrect password', async () => {
        const response = await request(app)
            .post('/api/auth/login')
            .send({
                email: 'newuser@example.com',
                password: 'wrongpassword123'
            });

        expect(response.status).toBe(401);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe('Invalid email or password.');
    });

    // 18
    it('should logout successfully and clear the authentication cookie', async () => {
        const response = await request(app)
            .post('/api/auth/logout');

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.message).toBe('Logout successful.');

        const cookie = response.headers['set-cookie'][0];

        expect(cookie).toContain('collabdocs_token=');
        expect(cookie.toLowerCase()).toContain('httponly');
        expect(cookie.toLowerCase()).toContain('expires=thu, 01 jan 1970');
    });

    // 19
    it('should create a document successfully', async () => {
        const user = await getUser();
        const token = createToken(user);

        const response = await request(app)
            .post('/api/documents')
            .set('Cookie', `collabdocs_token=${token}`)
            .send({
                title: 'Automated Test Document',
                description: 'Created during automated testing'
            });

        expect(response.status).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.document.title).toBe('Automated Test Document');
        expect(response.body.document.description).toBe(
            'Created during automated testing'
        );
        expect(response.body.document.owner).toBe(user._id.toString());
    });

    // 20
    it('should fetch all documents belonging to the logged-in user', async () => {
        const user = await getUser();
        const token = createToken(user);

        const response = await request(app)
            .get('/api/documents')
            .set('Cookie', `collabdocs_token=${token}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.ownedDocuments.length).toBeGreaterThan(0);

        expect(
            response.body.ownedDocuments.some(
                doc => doc.title === 'Automated Test Document'
            )
        ).toBe(true);
    });

    // 21
    it('should fetch a single document successfully', async () => {
        const user = await getUser();

        const document = await mongoose.model('Document').findOne({
            title: 'Automated Test Document'
        });

        const token = createToken(user);

        const response = await request(app)
            .get(`/api/documents/${document._id}`)
            .set('Cookie', `collabdocs_token=${token}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.document.title).toBe('Automated Test Document');
        expect(response.body.role).toBe('owner');
    });

    // 22
    it('should update a document successfully', async () => {
        const user = await getUser();

        const document = await mongoose.model('Document').findOne({
            title: 'Automated Test Document'
        });

        const token = createToken(user);

        const response = await request(app)
            .put(`/api/documents/${document._id}`)
            .set('Cookie', `collabdocs_token=${token}`)
            .send({
                title: 'Updated Automated Test Document',
                description: 'Updated during automated testing',
                content: 'This is updated test content.'
            });

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.document.title).toBe(
            'Updated Automated Test Document'
        );
        expect(response.body.document.content).toBe(
            'This is updated test content.'
        );
    });

    // 23
    it('should reject an invalid document ID', async () => {
        const user = await getUser();
        const token = createToken(user);

        const response = await request(app)
            .get('/api/documents/invalid-id')
            .set('Cookie', `collabdocs_token=${token}`);

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe('Invalid document ID.');
    });

    // 24
    it('should delete a document successfully', async () => {
        const user = await getUser();

        const document = await mongoose.model('Document').findOne({
            title: 'Updated Automated Test Document'
        });

        const token = createToken(user);

        const response = await request(app)
            .delete(`/api/documents/${document._id}`)
            .set('Cookie', `collabdocs_token=${token}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.message).toBe(
            'Document and all related data deleted successfully.'
        );

        const deletedDocument = await mongoose.model('Document').findById(
            document._id
        );

        expect(deletedDocument).toBeNull();
    });

    // 25
    it('should prevent another user from accessing a private document', async () => {
        const User = mongoose.model('User');
        const Document = mongoose.model('Document');

        const secondUser = await User.create({
            name: 'Second Test User',
            email: 'seconduser@example.com',
            password: 'hashedpassword123'
        });

        const privateDocument = await Document.create({
            title: 'Private Test Document',
            owner: (await getUser())._id
        });

        const token = createToken(secondUser);

        const response = await request(app)
            .get(`/api/documents/${privateDocument._id}`)
            .set('Cookie', `collabdocs_token=${token}`);

        expect(response.status).toBe(403);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe(
            'You do not have access to this document.'
        );
    });

    // 26
    it('should prevent another user from deleting a document', async () => {
        const User = mongoose.model('User');
        const Document = mongoose.model('Document');

        const owner = await getUser();
        const secondUser = await getUser('seconduser@example.com');

        const privateDocument = await Document.create({
            title: 'Owner Only Delete Test',
            owner: owner._id
        });

        const token = createToken(secondUser);

        const response = await request(app)
            .delete(`/api/documents/${privateDocument._id}`)
            .set('Cookie', `collabdocs_token=${token}`);

        expect(response.status).toBe(404);
        expect(response.body.success).toBe(false);

        const existingDocument = await Document.findById(privateDocument._id);

        expect(existingDocument).not.toBeNull();
    });

    // 27
    it('should reject document creation without a valid title', async () => {
        const user = await getUser();
        const token = createToken(user);

        const response = await request(app)
            .post('/api/documents')
            .set('Cookie', `collabdocs_token=${token}`)
            .send({
                title: '   ',
                description: 'Invalid document'
            });

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe(
            'Title is required and must not exceed 100 characters.'
        );
    });

    // 28
    it('should reject document titles longer than 100 characters', async () => {
        const user = await getUser();
        const token = createToken(user);

        const response = await request(app)
            .post('/api/documents')
            .set('Cookie', `collabdocs_token=${token}`)
            .send({
                title: 'A'.repeat(101),
                description: 'Testing long title'
            });

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
    });

    // 29
    it('should reject registration when the name is missing', async () => {
        const response = await request(app)
            .post('/api/auth/register')
            .send({
                name: '',
                email: 'missingname@example.com',
                password: 'password123'
            });

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
    });

    // 30
    it('should enforce the authentication rate limit during registration', async () => {
        const response = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Long Password User',
                email: 'longpassword@example.com',
                password: 'A'.repeat(73)
            });

        expect(response.status).toBe(429);
        expect(response.body.success).toBe(false);
    });

    // 31
    it('should enforce the authentication rate limit during login', async () => {
        const response = await request(app)
            .post('/api/auth/login')
            .send({
                email: 'not-an-email',
                password: 'password123'
            });

        expect(response.status).toBe(429);
        expect(response.body.success).toBe(false);
    });

    // 32
    it('should reject unauthenticated document creation', async () => {
        const response = await request(app)
            .post('/api/documents')
            .send({
                title: 'Unauthorized Document'
            });

        expect(response.status).toBe(401);
    });

    // 33
    it('should reject unauthenticated document updates', async () => {
        const response = await request(app)
            .put('/api/documents/507f1f77bcf86cd799439011')
            .send({
                title: 'Unauthorized Update'
            });

        expect(response.status).toBe(401);
    });

    // 34
    it('should reject unauthenticated document deletion', async () => {
        const response = await request(app)
            .delete('/api/documents/507f1f77bcf86cd799439011');

        expect(response.status).toBe(401);
    });

    // 35
    it('should accept a document title of exactly 100 characters', async () => {
        const user = await getUser();
        const token = createToken(user);

        const response = await request(app)
            .post('/api/documents')
            .set('Cookie', `collabdocs_token=${token}`)
            .send({
                title: 'A'.repeat(100),
                description: 'Testing maximum valid title'
            });

        expect(response.status).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.document.title.length).toBe(100);

        await mongoose.model('Document').deleteOne({
            _id: response.body.document._id
        });
    });

    // 36
    it('should reject a document description longer than 500 characters', async () => {
        const user = await getUser();
        const token = createToken(user);

        const response = await request(app)
            .post('/api/documents')
            .set('Cookie', `collabdocs_token=${token}`)
            .send({
                title: 'Long Description Test',
                description: 'A'.repeat(501)
            });

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
    });

    // 37
    it('should return 404 when a document does not exist', async () => {
        const user = await getUser();
        const token = createToken(user);

        const response = await request(app)
            .get('/api/documents/507f1f77bcf86cd799439011')
            .set('Cookie', `collabdocs_token=${token}`);

        expect(response.status).toBe(404);
        expect(response.body.success).toBe(false);
    });

    // 38
    it('should reject document updates with an invalid ID', async () => {
        const user = await getUser();
        const token = createToken(user);

        const response = await request(app)
            .put('/api/documents/invalid-id')
            .set('Cookie', `collabdocs_token=${token}`)
            .send({
                title: 'Invalid ID Update'
            });

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
    });

    // 39
    it('should reject document deletion with an invalid ID', async () => {
        const user = await getUser();
        const token = createToken(user);

        const response = await request(app)
            .delete('/api/documents/invalid-id')
            .set('Cookie', `collabdocs_token=${token}`);

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
    });

    // 40
    it('should prevent another user from updating a private document', async () => {
        const User = mongoose.model('User');
        const Document = mongoose.model('Document');

        const owner = await getUser();
        const secondUser = await getUser('seconduser@example.com');

        const privateDocument = await Document.create({
            title: 'Private Update Test',
            owner: owner._id
        });

        const token = createToken(secondUser);

        const response = await request(app)
            .put(`/api/documents/${privateDocument._id}`)
            .set('Cookie', `collabdocs_token=${token}`)
            .send({
                title: 'Unauthorized Title Change'
            });

        expect(response.status).toBe(403);
        expect(response.body.success).toBe(false);

        const unchangedDocument = await Document.findById(privateDocument._id);

        expect(unchangedDocument.title).toBe('Private Update Test');
    });

});
