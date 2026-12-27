
import { useState, useEffect, lazy, Suspense} from 'react';
import { createCollaborationProvider } from '../collaborationProvider';
const Editor = lazy(() => import('../components/Editor'));
import { getDocumentById, updateDocument } from '../api/documentApi';
import {
    shareDocument,
    getCollaborators,
    updateCollaboratorRole,
    removeCollaborator
} from '../api/permissionApi';

import {
    getComments,
    createComment,
    toggleCommentResolved
} from '../api/commentApi';

import {
    getVersions,
    createVersion,
    restoreVersion
} from '../api/versionApi';

import { getActivities } from '../api/activityApi';


function DocumentEditor({ documentId, onBack, user, onLogout }) {

    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [content, setContent] = useState('');
    const [role, setRole] = useState('');

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [collaboration, setCollaboration] = useState(null);

    const isOwner = role === 'owner';
    const canEditContent = isOwner || role === 'editor';
    const canSave = canEditContent;

    const [showShareDialog, setShowShareDialog] = useState(false);
    const [shareEmail, setShareEmail] = useState('');
    const [shareRole, setShareRole] = useState('editor');
    const [collaborators, setCollaborators] = useState([]);
    const [sharing, setSharing] = useState(false);
    const [shareError, setShareError] = useState('');
    const [shareMessage, setShareMessage] = useState('');

    const [comments, setComments] = useState([]);
    const [commentText, setCommentText] = useState('');
    const [commentsLoading, setCommentsLoading] = useState(false);
    const [commentError, setCommentError] = useState('');

    const [replyingTo, setReplyingTo] = useState(null);
    const [replyText, setReplyText] = useState('');

    const [versions, setVersions] = useState([]);
    const [versionsLoading, setVersionsLoading] = useState(false);
    const [versionError, setVersionError] = useState('');
    const [versionMessage, setVersionMessage] = useState('');

    const [restoreRequest, setRestoreRequest] = useState(null);

    const [activities, setActivities] = useState([]);
    const [activitiesLoading, setActivitiesLoading] = useState(false);
    const [activityError, setActivityError] = useState('');

    const [connectionStatus, setConnectionStatus] = useState('connecting');
    const [connectionError, setConnectionError] = useState('');

    // 1. Fetch document and user role
    useEffect(() => {
        const fetchDocument = async () => {
            try {
                setLoading(true);
                setError('');

                const response = await getDocumentById(documentId);

                const document = response.data.document;

                setTitle(document.title);
                setDescription(document.description);
                setContent(document.content || '');
                setRole(response.data.role);

            } catch (error) {
                console.error('Error fetching document:', error);
                setError('Failed to load document.');

            } finally {
                setLoading(false);
            }
        };

        fetchDocument();

    }, [documentId]);

    const fetchComments = async () => {
    try {
        setCommentsLoading(true);
        setCommentError('');

        const response = await getComments(documentId);

        setComments(response.data.comments || []);

    } catch (error) {
        setCommentError(
            error.response?.data?.message || 'Failed to load comments.'
        );
    } finally {
        setCommentsLoading(false);
    }
};

const fetchVersions = async () => {
    try {
        setVersionsLoading(true);
        setVersionError('');

        const response = await getVersions(documentId);

        setVersions(response.data.versions || []);

    } catch (error) {
        setVersionError(
            error.response?.data?.message ||
            'Failed to load version history.'
        );
    } finally {
        setVersionsLoading(false);
    }
};

// Fetch document activity history
const fetchActivities = async () => {
    try {
        setActivitiesLoading(true);
        setActivityError('');

        const response = await getActivities(documentId);

        setActivities(response.data.activities || []);

    } catch (error) {
        setActivityError(
            error.response?.data?.message ||
            'Failed to load activity history.'
        );
    } finally {
        setActivitiesLoading(false);
    }
};

useEffect(() => {
    if (documentId) {
        fetchComments();
    }
}, [documentId]);

useEffect(() => {
    if (documentId) {
        fetchVersions();
    }
}, [documentId]);

useEffect(() => {
    if (documentId) {
        fetchActivities();
    }
}, [documentId]);


    // 2. Connect to Yjs WebSocket server
useEffect(() => {

    if (!documentId) return;

    let ydoc;
    let provider;

    try {

        setConnectionStatus('connecting');
        setConnectionError('');

        const collaborationData =
            createCollaborationProvider(documentId);

        ydoc = collaborationData.ydoc;
        provider = collaborationData.provider;

        // Track connection status
        const handleStatus = ({ status }) => {

            setConnectionStatus(status);

            if (status === 'connected') {
                setConnectionError('');
            }
        };

        // Handle connection errors
        const handleConnectionError = () => {

            setConnectionError(
                'Unable to connect to the collaboration server. Reconnecting...'
            );
        };

        // Handle connection closure
        const handleConnectionClose = () => {

            setConnectionError(
                'Connection lost. Attempting to reconnect...'
            );
        };

        // Handle successful synchronization
        const handleSync = (isSynced) => {

            if (isSynced) {

                console.log(
                    'Collaboration connected and synced!'
                );

                setCollaboration({ ydoc, provider });
                setConnectionStatus('connected');
                setConnectionError('');

            }
        };

        provider.on('status', handleStatus);
        provider.on('connection-error', handleConnectionError);
        provider.on('connection-close', handleConnectionClose);
        provider.on('sync', handleSync);

        return () => {

            provider.off('status', handleStatus);
            provider.off('connection-error', handleConnectionError);
            provider.off('connection-close', handleConnectionClose);
            provider.off('sync', handleSync);

            provider.destroy();
            ydoc.destroy();

            setCollaboration(null);
        };

    } catch (error) {

        console.error(
            'Collaboration initialization failed:',
            error
        );

        setConnectionStatus('disconnected');

        setConnectionError(
            error.message || 'Failed to initialize collaboration.'
        );
    }

}, [documentId]);


    // 3. Save document
    const handleSave = async () => {

        if (!canSave) return;

        try {
            setSaving(true);
            setError('');

            // Editors can update content only.
            // Owners can update all document details.
            const updatedData = isOwner
                ? { title, description, content }
                : { content };

            const response = await updateDocument(
                documentId,
                updatedData
            );

            if (response.data.success) {
                alert('Document saved successfully!');
            }

        } catch (error) {
            console.error('Error saving document:', error);
            setError('Failed to save document.');

        } finally {
            setSaving(false);
        }
    };

   const handleCreateVersion = async () => {
    try {
        setVersionError('');
        setVersionMessage('');

        const response = await createVersion(documentId, {
            title,
            description,
            content
        });

        setVersions((previousVersions) => [
            response.data.version,
            ...previousVersions
        ]);

        setVersionMessage('Version saved successfully!');

    } catch (error) {
        setVersionError(
            error.response?.data?.message ||
            'Failed to save version.'
        );
    }
};

const handleRestoreVersion = async (version) => {

    if (!canEditContent) return;

    const confirmed = window.confirm(
        `Are you sure you want to restore "${version.title}"? Your current document will first be saved as a backup version.`
    );

    if (!confirmed) return;

    try {
        setVersionError('');
        setVersionMessage('');

        // Step 1: Save current document as a backup
        await createVersion(documentId, {
            title,
            description,
            content
        });

        // Step 2: Restore the selected version
        const response = await restoreVersion(
            documentId,
            version._id
        );

        const restoredVersion = response.data.version;

        // Step 3: Restore document details
        setTitle(restoredVersion.title);
        setDescription(restoredVersion.description || '');

        // Step 4: Send restored content to Tiptap
        setRestoreRequest({
            content: restoredVersion.content || '<p></p>'
        });

        // Step 5: Refresh version history
        await fetchVersions();

        setVersionMessage(
            'Version restored successfully! Your previous content was backed up.'
        );

    } catch (error) {
        console.error('Error restoring version:', error);

        setVersionError(
            error.response?.data?.message ||
            'Failed to restore version.'
        );
    }
};
    const handleCreateComment = async (event) => {
    event.preventDefault();

    if (!commentText.trim()) {
        return;
    }

    try {
        setCommentError('');

        const response = await createComment(documentId, {
            content: commentText
        });

        setComments((previousComments) => [
            ...previousComments,
            response.data.comment
        ]);

        setCommentText('');

    } catch (error) {
        setCommentError(
            error.response?.data?.message || 'Failed to create comment.'
        );
    }
};

const handleCreateReply = async (event) => {
    event.preventDefault();

    if (!replyText.trim() || !replyingTo) {
        return;
    }

    try {
        setCommentError('');

        const response = await createComment(documentId, {
            content: replyText,
            parentComment: replyingTo
        });

        setComments((previousComments) => [
            ...previousComments,
            response.data.comment
        ]);

        setReplyText('');
        setReplyingTo(null);

    } catch (error) {
        setCommentError(
            error.response?.data?.message || 'Failed to create reply.'
        );
    }
};

const handleToggleResolved = async (commentId) => {
    try {
        setCommentError('');

        const response = await toggleCommentResolved(
            documentId,
            commentId
        );

        const updatedComment = response.data.comment;

        setComments((previousComments) =>
            previousComments.map((comment) =>
                comment._id === commentId
                    ? {
                        ...comment,
                        isResolved: updatedComment.isResolved
                    }
                    : comment
            )
        );

    } catch (error) {
        setCommentError(
            error.response?.data?.message ||
            'Failed to update comment status.'
        );
    }
};

    // Fetch collaborators
const fetchCollaborators = async () => {
    try {
        const response = await getCollaborators(documentId);

        setCollaborators(response.data.collaborators || []);

    } catch (error) {
        console.error('Error fetching collaborators:', error);
        setShareError('Failed to load collaborators.');
    }
};


// Open Share dialog
const handleOpenShare = async () => {
    setShowShareDialog(true);
    setShareError('');
    setShareMessage('');

    await fetchCollaborators();
};


// Share document
const handleShare = async (e) => {
    e.preventDefault();

    if (!shareEmail.trim()) {
        setShareError('Please enter an email address.');
        return;
    }

    try {
        setSharing(true);
        setShareError('');
        setShareMessage('');

        await shareDocument(documentId, {
            email: shareEmail.trim(),
            role: shareRole
        });

        setShareMessage('Document shared successfully!');
        setShareEmail('');

        await fetchCollaborators();

    } catch (error) {
        setShareError(
            error.response?.data?.message || 'Failed to share document.'
        );

    } finally {
        setSharing(false);
    }
};


// Change collaborator role
const handleRoleChange = async (userId, newRole) => {
    try {
        await updateCollaboratorRole(documentId, userId, newRole);

        await fetchCollaborators();

        setShareMessage('Collaborator role updated successfully.');

    } catch (error) {
        setShareError(
            error.response?.data?.message || 'Failed to update role.'
        );
    }
};


// Remove collaborator
const handleRemoveCollaborator = async (userId) => {
    const confirmed = window.confirm(
        'Are you sure you want to remove this collaborator?'
    );

    if (!confirmed) return;

    try {
        await removeCollaborator(documentId, userId);

        await fetchCollaborators();

        setShareMessage('Collaborator access removed.');

    } catch (error) {
        setShareError(
            error.response?.data?.message || 'Failed to remove collaborator.'
        );
    }
};


    // 4. Render UI
    return (
        <div className="min-h-screen bg-slate-50">

           <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-4 py-3 sm:flex-nowrap sm:px-6 sm:py-4">

                <button
                    onClick={onBack}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-100"
                >
                    ← Back to Dashboard
                </button>

                <h2 className="text-xl font-bold text-indigo-600">
                    📄 CollabDocs
                </h2>

               <div className="flex w-full flex-wrap items-center justify-between gap-2 text-xs text-slate-600 sm:w-auto sm:flex-nowrap sm:justify-end sm:gap-3 sm:text-sm">

    {isOwner && (
        <button
            onClick={handleOpenShare}
            className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
        >
            Share
        </button>
    )}

   <span className="max-w-28 truncate sm:max-w-none">
    {user?.name}
</span>

    <span className="rounded-full bg-indigo-50 px-3 py-1 font-medium text-indigo-600">
        {role.toUpperCase()}
    </span>

</div>

            </header>


           <main className="mx-auto w-full max-w-5xl px-3 py-5 sm:px-4 sm:py-8">
                {loading ? (
                    <p className="text-center text-slate-500">
                        Loading document...
                    </p>
                ) : error ? (
                    <p className="text-center text-red-500">
                        {error}
                    </p>
                ) : (
                    <div className="space-y-6">

                       <div className="rounded-xl bg-white p-4 shadow-sm sm:p-6">

                            <label className="mb-2 block font-semibold text-slate-700">
                                Document Title
                            </label>

                            <input
                                type="text"
                                value={title}
                                readOnly={!isOwner}
                                onChange={(e) => setTitle(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500 read-only:bg-slate-100 read-only:cursor-not-allowed"
                            />

                            <label className="mb-2 mt-5 block font-semibold text-slate-700">
                                Description
                            </label>

                            <textarea
                                value={description}
                                readOnly={!isOwner}
                                onChange={(e) => setDescription(e.target.value)}
                                rows="2"
                                className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500 read-only:bg-slate-100 read-only:cursor-not-allowed"
                            />

                        </div>


                        {/* Rich Text Editor */}
                        <div className="rounded-xl bg-white p-2 shadow-sm">

                           {collaboration ? (
    <Suspense
        fallback={
            <div className="p-6 text-center text-slate-600">
                Loading text editor...
            </div>
        }
    >
        <Editor
            ydoc={collaboration.ydoc}
            provider={collaboration.provider}
            user={user}
            initialContent={content}
            onChange={setContent}
            editable={canEditContent}
            restoreRequest={restoreRequest}
        />
    </Suspense>
) : (
                                <div className="p-6 text-center">

    <p className="text-slate-600">
        {connectionStatus === 'connecting'
            ? 'Connecting to collaboration server...'
            : 'Waiting for document synchronization...'}
    </p>

    {connectionError && (
        <p className="mt-2 text-sm text-red-600">
            {connectionError}
        </p>
    )}

</div>


                            )}

                        </div>

                        <div className="mt-3 flex items-center gap-2 text-sm">

    <span
        className={`h-2.5 w-2.5 rounded-full ${
            connectionStatus === 'connected'
                ? 'bg-green-500'
                : connectionStatus === 'connecting'
                    ? 'bg-amber-500'
                    : 'bg-red-500'
        }`}
    />

    <span className="text-slate-600">
        {connectionStatus === 'connected'
            ? 'Connected'
            : connectionStatus === 'connecting'
                ? 'Connecting...'
                : 'Disconnected'}
    </span>

</div>

                        {/* Comments Section */}
<div className="mt-6 rounded-xl border border-slate-200 bg-white p-4 sm:mt-8 sm:p-6">

    <div className="mb-4 flex items-center justify-between">

    <h2 className="text-xl font-semibold text-slate-800">
        Activity History ({activities.length})
    </h2>

    <button
        onClick={fetchActivities}
        disabled={activitiesLoading}
        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
    >
        {activitiesLoading ? 'Refreshing...' : 'Refresh'}
    </button>

</div>

    <form onSubmit={handleCreateComment}>

        <textarea
            value={commentText}
            onChange={(event) => setCommentText(event.target.value)}
            placeholder="Write a comment..."
            rows="3"
            className="w-full rounded-lg border border-slate-300 p-3 outline-none focus:border-indigo-500"
        />

        <button
            type="submit"
            disabled={!commentText.trim()}
            className="mt-3 rounded-lg bg-indigo-600 px-5 py-2 text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
            Add Comment
        </button>

    </form>

    {commentError && (
        <p className="mt-3 text-sm text-red-500">
            {commentError}
        </p>
    )}

    <div className="mt-6 space-y-4">

        {commentsLoading ? (
            <p className="text-slate-500">Loading comments...</p>
        ) : comments.length === 0 ? (
            <p className="text-slate-500">
                No comments yet. Start the conversation!
            </p>
        ) : (
            comments
    .filter((comment) => !comment.parentComment)
    .map((comment) => (
        <div
    key={comment._id}
    className={`rounded-lg border p-4 ${
        comment.isResolved
            ? 'border-green-200 bg-green-50 opacity-75'
            : 'border-slate-200 bg-slate-50'
    }`}
>
            <p className="font-semibold text-slate-800">
    {comment.user?.name || 'Unknown User'}
</p>

{comment.isResolved && (
    <span className="mt-1 inline-block rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-700">
        Resolved
    </span>
)}

            <p className="mt-2 text-slate-700">
                {comment.content}
            </p>

            <p className="mt-2 text-xs text-slate-400">
                {new Date(comment.createdAt).toLocaleString()}
            </p>

            <button
    onClick={() => handleToggleResolved(comment._id)}
    className="mt-2 text-sm font-medium text-green-600 hover:text-green-800"
>
    {comment.isResolved ? 'Reopen Discussion' : 'Resolve Discussion'}
</button>

            <button
                onClick={() => {
                    setReplyingTo(comment._id);
                    setReplyText('');
                }}
                className="mt-3 text-sm font-medium text-indigo-600 hover:text-indigo-800"
            >
                Reply
            </button>

            {replyingTo === comment._id && (
                <form onSubmit={handleCreateReply} className="mt-3">

                    <textarea
                        value={replyText}
                        onChange={(event) => setReplyText(event.target.value)}
                        placeholder="Write a reply..."
                        rows="2"
                        className="w-full rounded-lg border border-slate-300 p-3 outline-none focus:border-indigo-500"
                    />

                    <div className="mt-2 flex gap-2">

                        <button
                            type="submit"
                            disabled={!replyText.trim()}
                            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white disabled:opacity-50"
                        >
                            Send Reply
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setReplyingTo(null);
                                setReplyText('');
                            }}
                            className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
                        >
                            Cancel
                        </button>

                    </div>
                </form>
            )}

            {/* Display replies */}
            <div className="ml-6 mt-4 space-y-3 border-l-2 border-slate-200 pl-4">

                {comments
                    .filter(
                        (reply) =>
                            reply.parentComment === comment._id ||
                            reply.parentComment?._id === comment._id
                    )
                    .map((reply) => (
                        <div key={reply._id}>

                            <p className="font-semibold text-slate-700">
                                {reply.user?.name || 'Unknown User'}
                            </p>

                            <p className="mt-1 text-sm text-slate-600">
                                {reply.content}
                            </p>

                            <p className="mt-1 text-xs text-slate-400">
                                {new Date(reply.createdAt).toLocaleString()}
                            </p>

                        </div>
                    ))}

            </div>

        </div>
    ))
        )}

    </div>

</div>


{/* Version History Section */}
<div className="mt-8 rounded-xl border border-slate-200 bg-white p-6">

    <h2 className="mb-4 text-xl font-semibold text-slate-800">
        Version History ({versions.length})
    </h2>

    {versionError && (
    <p className="mb-3 text-sm text-red-600">
        {versionError}
    </p>
)}

    {versionsLoading ? (
        <p className="text-slate-500">
            Loading version history...
        </p>
    ) : versions.length === 0 ? (
        <p className="text-slate-500">
            No saved versions yet.
        </p>
    ) : (
        <div className="space-y-4">

            {versions.map((version) => (
                <div
                    key={version._id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-4"
                >

                    <h3 className="font-semibold text-slate-800">
                        {version.title}
                    </h3>

                    <p className="mt-1 text-sm text-slate-600">
                        {version.description || 'No description'}
                    </p>

                    <p className="mt-2 text-xs text-slate-500">
                        Saved by: {version.createdBy?.name || 'Unknown User'}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                        {new Date(version.createdAt).toLocaleString()}
                    </p>

                    <details className="mt-3">
                        <summary className="cursor-pointer text-sm font-medium text-indigo-600">
                            View saved content
                        </summary>

                        <p className="mt-3 whitespace-pre-wrap wrap-break-words rounded-lg bg-white p-3 text-sm text-slate-700">
                            {version.content
                                ?.replace(/<[^>]*>/g, ' ')
                                .replace(/\s+/g, ' ')
                                .trim() || 'No content saved.'}
                        </p>
                    </details>

                    {canEditContent && (
    <button
        onClick={() => handleRestoreVersion(version)}
        className="mt-4 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600"
    >
        Restore This Version
    </button>
)}

                </div>
            ))}

        </div>
    )}

</div>



                        <div className="flex flex-col items-end">

    {canSave ? (
        <>
            <div className="flex items-center gap-3">

                <button
                    onClick={handleCreateVersion}
                    disabled={!canEditContent}
                    className="rounded-lg bg-purple-600 px-5 py-2 text-white hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    Save Version
                </button>

                <button
                    onClick={handleSave}
                    disabled={saving || !collaboration}
                    className="rounded-lg bg-indigo-600 px-6 py-3 font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {saving ? 'Saving...' : 'Save Changes'}
                </button>

            </div>

            {versionMessage && (
                <p className="mt-3 text-right text-sm text-green-600">
                    {versionMessage}
                </p>
            )}

            {versionError && (
                <p className="mt-3 text-right text-sm text-red-600">
                    {versionError}
                </p>
            )}
        </>
    ) : (
        <p className="text-sm text-slate-500">
            You have view-only access to this document.
        </p>
    )}

    {/* Activity History Section */}
<div className="mt-8 rounded-xl border border-slate-200 bg-white p-6">

    <h2 className="mb-4 text-xl font-semibold text-slate-800">
        Activity History ({activities.length})
    </h2>

    {activityError && (
        <p className="mb-3 text-sm text-red-600">
            {activityError}
        </p>
    )}

    {activitiesLoading ? (
        <p className="text-slate-500">
            Loading activity history...
        </p>
    ) : activities.length === 0 ? (
        <p className="text-slate-500">
            No activities recorded yet.
        </p>
    ) : (
        <div className="space-y-4">

            {activities.map((activity) => (
                <div
                    key={activity._id}
                    className="flex gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4"
                >

                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-600">
                        {activity.user?.name?.charAt(0).toUpperCase() || 'U'}
                    </div>

                    <div className="min-w-0">

                        <p className="font-semibold text-slate-800">
                            {activity.user?.name || 'Unknown User'}
                        </p>

                        <p className="mt-1 text-sm text-slate-600">
                            {activity.details}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                            {new Date(activity.createdAt).toLocaleString()}
                        </p>

                    </div>

                </div>
            ))}

        </div>
    )}

</div>

</div>


                    </div>
                )}

            </main>


{/* Share Dialog */}
{showShareDialog && (
  <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-4">
      <div className="my-auto w-full max-w-lg rounded-2xl bg-white p-4 shadow-xl sm:p-6">
            {/* Dialog Header */}
            <div className="mb-6 flex items-center justify-between">

                <h2 className="text-xl font-bold text-slate-800">
                    Share Document
                </h2>

                <button
                    onClick={() => setShowShareDialog(false)}
                    className="text-2xl text-slate-500 hover:text-slate-800"
                >
                    ×
                </button>

            </div>


            {/* Invitation Form */}
            <form onSubmit={handleShare} className="space-y-4">

                <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                        Add people by email
                    </label>

                    <input
                        type="email"
                        value={shareEmail}
                        onChange={(e) => setShareEmail(e.target.value)}
                        placeholder="Enter registered user's email"
                        required
                        className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500"
                    />
                </div>


                <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                        Select permission
                    </label>

                    <select
                        value={shareRole}
                        onChange={(e) => setShareRole(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500"
                    >
                        <option value="editor">Editor — Can edit content</option>
                        <option value="viewer">Viewer — Can only read</option>
                    </select>
                </div>


                <button
                    type="submit"
                    disabled={sharing}
                    className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                    {sharing ? 'Sharing...' : 'Share Document'}
                </button>

            </form>


            {/* Feedback Messages */}
            {shareError && (
                <p className="mt-4 text-sm text-red-600">
                    {shareError}
                </p>
            )}

            {shareMessage && (
                <p className="mt-4 text-sm text-green-600">
                    {shareMessage}
                </p>
            )}


            {/* Collaborators */}
            <div className="mt-7 border-t border-slate-200 pt-5">

                <h3 className="mb-4 font-semibold text-slate-800">
                    People with access
                </h3>

                {collaborators.length === 0 ? (
                    <p className="text-sm text-slate-500">
                        No collaborators yet.
                    </p>
                ) : (
                    <div className="space-y-3">

                        {collaborators.map((collaborator) => (
                            <div
                                key={collaborator._id}
                                className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-3"
                            >

                                <div className="min-w-0">
                                    <p className="truncate font-medium text-slate-800">
                                        {collaborator.user?.name || 'User'}
                                    </p>

                                    <p className="truncate text-sm text-slate-500">
                                        {collaborator.user?.email}
                                    </p>
                                </div>


                                <div className="flex shrink-0 items-center gap-2">

                                    <select
                                        value={collaborator.role}
                                        onChange={(e) =>
                                            handleRoleChange(
                                                collaborator.user?._id,
                                                e.target.value
                                            )
                                        }
                                        className="rounded-md border border-slate-300 bg-white px-2 py-2 text-sm"
                                    >
                                        <option value="editor">Editor</option>
                                        <option value="viewer">Viewer</option>
                                    </select>

                                    <button
                                        onClick={() =>
                                            handleRemoveCollaborator(
                                                collaborator.user?._id
                                            )
                                        }
                                        className="rounded-md px-2 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                                    >
                                        Remove
                                    </button>

                                </div>

                            </div>
                        ))}

                    </div>
                )}

            </div>

        </div>

    </div>
)}


        </div>
    );
}

export default DocumentEditor;
