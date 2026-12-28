# CollabDocs

A full-stack real-time collaborative document editor built with the MERN stack. CollabDocs lets authenticated users create and manage documents, share them with collaborators, and edit together with live synchronization.

**Live Demo:** https://collabdocs-txlg.onrender.com  
**Repository:** https://github.com/SoulAnish/CollabDocs

## Features

- **Real-time collaborative editing:** Multiple users can edit the same document with Yjs and WebSockets.
- **Authentication:** User registration and login with JWT-based authentication.
- **Role-based sharing:** Share documents with collaborators as editors or viewers.
- **Comments:** Add comments to documents.
- **Version history:** Browse previous document versions and restore them.
- **Notifications and activity tracking:** Keep track of document-related events.
- **Persistent storage:** Store application data in MongoDB Atlas.
- **Production deployment:** Serve the React frontend, Express API, and Yjs WebSocket service from one Render web service.


## Screenshots

### Dashboard
![CollabDocs Dashboard](screenshots/dashboard.png)

### Document Editor
![Document Editor](screenshots/document-editor.png)

### Real-Time Collaboration
![Real-Time Collaboration](screenshots/collaboration.png)

### Sharing and Permissions
![Sharing and Permissions](screenshots/sharing-permissions.png)


## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS, Tiptap |
| Backend | Node.js, Express |
| Database | MongoDB, Mongoose |
| Real-time collaboration | Yjs, y-websocket, ws |
| Authentication | JWT, bcryptjs, HTTP-only cookies |
| Deployment | Render, MongoDB Atlas |
| Testing | Vitest, Supertest, mongodb-memory-server |

## Architecture

In production, the Express application serves the built React frontend and REST API. The Yjs WebSocket handler is attached to the same HTTP server, so the browser can use the same deployed host for both HTTP and WebSocket connections.

```text
                 Browser (React + Tiptap)
                          |
                HTTPS / WSS (same host)
                          |
                Render Web Service
                 /                \
          Express API        Yjs WebSocket
                 \                /
                    MongoDB Atlas
```

For collaborative editing, each document is represented by a shared Yjs document. Connected clients exchange updates through the WebSocket server. The server authenticates connections and checks document ownership or collaborator permissions before allowing access.

## Getting Started

### Prerequisites

- Node.js (LTS recommended)
- npm
- A MongoDB database (local MongoDB or MongoDB Atlas)

### 1. Clone the repository

```bash
git clone https://github.com/SoulAnish/CollabDocs.git
cd CollabDocs
```

### 2. Install dependencies

```bash
npm install --prefix zbackend
npm install --prefix frontend
```

### 3. Configure environment variables

Create `zbackend/.env`:

```env
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
CLIENT_URL=http://localhost:5173
PORT=5000
NODE_ENV=development
```

Create `frontend/.env` for local development:

```env
VITE_API_URL=http://localhost:5000
VITE_WS_URL=ws://localhost:5000
```

Replace the MongoDB URI and JWT secret with your own values. Do not commit either `.env` file or share your secrets publicly.

### 4. Start the backend

From the repository root:

```bash
npm run dev --prefix zbackend
```

The backend runs at `http://localhost:5000`.

### 5. Start the frontend

Open another terminal at the repository root:

```bash
npm run dev --prefix frontend
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

## Production Deployment

The deployed application uses one Render Web Service for the frontend, Express API, and Yjs WebSocket server.

**Build command:**

```bash
npm ci --prefix zbackend && npm ci --include=dev --prefix frontend && npm run build --prefix frontend
```

**Start command:**

```bash
npm start --prefix zbackend
```

Configure these environment variables in the Render service:

| Variable | Description |
|---|---|
| `NODE_ENV` | Set to `production` |
| `MONGO_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | A strong, private production secret |
| `CLIENT_URL` | The deployed frontend origin, e.g. `https://your-service.onrender.com` |

Render supplies the `PORT` variable. In production, the frontend and WebSocket client use the same host, so local `VITE_API_URL` and `VITE_WS_URL` values are not required.

## Run Tests

Backend tests are run with Vitest:

```bash
npm test --prefix zbackend
```

## Project Structure

```text
CollabDocs/
├── frontend/             # React + Vite application
│   └── src/
│       ├── api/          # Frontend API clients
│       ├── components/   # Reusable UI components
│       └── ...
└── zbackend/             # Express API and Yjs WebSocket server
    ├── middleware/       # Authentication and related middleware
    ├── models/           # Mongoose models
    ├── routes/           # REST API routes
    ├── tests/            # Backend tests
    ├── app.js
    └── server.js
```

## Future Improvements

- Add automated end-to-end tests for multi-user collaboration.
- Improve observability with structured logging and monitoring.
- Add more collaboration and document-management capabilities.

---

Built as a full-stack project to explore real-time collaboration, backend authorization, and production deployment.
