
import { useState, useEffect, lazy, Suspense } from 'react';

import Navbar from '../components/Navbar';
import DocumentCard from '../components/DocumentCard';
import SearchBar from '../components/SearchBar';
const DocumentEditor = lazy(() => import('./DocumentEditor'));

import {
    getAllDocuments,
    createDocument,
    deleteDocument,
    updateDocument
} from '../api/documentApi';

function Dashboard({user, onLogout}) {

    const [search, setSearch] = useState("");

    const [documents, setDocuments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Create modal states
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [creating, setCreating] = useState(false);

    // Edit modal states
    const [editId, setEditId] = useState(null);
    const [editTitle, setEditTitle] = useState("");
    const [editDescription, setEditDescription] = useState("");

    //Editor modal states
    const [selectedDocumentId, setSelectedDocumentId] = useState(null);

    // Fetch all documents
    useEffect(() => {

        const fetchDocuments = async () => {
            try {
                setLoading(true);
                setError("");

                const response = await getAllDocuments();

                setDocuments(response.data.documents);

            } catch (error) {
                console.error(error);
                setError("Failed to load documents.");
            } finally {
                setLoading(false);
            }
        };

        fetchDocuments();

    }, []);

    // Open Create Modal
    const openCreateModal = () => {
        setTitle("");
        setDescription("");
        setIsCreateModalOpen(true);
    };

    // Close Create Modal
    const closeCreateModal = () => {
        setIsCreateModalOpen(false);
        setTitle("");
        setDescription("");
    };

    // Create document
    const handleCreateDocument = async (e) => {

        e.preventDefault();

        if (!title.trim()) {
            alert("Please enter a document title.");
            return;
        }

        try {

            setCreating(true);

            const response = await createDocument({
                title: title.trim(),
                description
            });

            setDocuments((previousDocuments) => [
    {
        ...response.data.document,
        role: 'owner',
        isOwner: true
    },
    ...previousDocuments
]);

            closeCreateModal();

            alert("Document created successfully!");

        } catch (error) {
            console.error("Create document error:", error);
            alert("Failed to create document.");
        } finally {
            setCreating(false);
        }
    };

    // Delete document
    const handleDeleteDocument = async (id) => {

        const confirmDelete = window.confirm(
            "Are you sure you want to delete this document?"
        );

        if (!confirmDelete) return;

        try {

            await deleteDocument(id);

            setDocuments((previousDocuments) =>
                previousDocuments.filter((doc) => doc._id !== id)
            );

        } catch (error) {
            console.error("Delete document error:", error);
            alert("Failed to delete document.");
        }
    };

    // Open Edit Modal
    const handleEditDocument = (document) => {

        setEditId(document.id);
        setEditTitle(document.title);
        setEditDescription(document.description || "");

    };

    // Open Document Editor
    const handleOpenDocument = (id) => {
    setSelectedDocumentId(id);
};

    // Close Edit Modal
    const closeEditModal = () => {
        setEditId(null);
        setEditTitle("");
        setEditDescription("");
    };

    // Update document
    const handleUpdateDocument = async (e) => {

        e.preventDefault();

        if (!editTitle.trim()) {
            alert("Document title cannot be empty.");
            return;
        }

        try {

            const response = await updateDocument(editId, {
                title: editTitle.trim(),
                description: editDescription
            });

            setDocuments((previousDocuments) =>
                previousDocuments.map((doc) =>
                   doc._id === editId
    ? {
        ...response.data.document,
        role: doc.role,
        isOwner: doc.isOwner
    }
    : doc
                )
            );

            closeEditModal();

            alert("Document updated successfully!");

        } catch (error) {
            console.error("Update document error:", error);
            alert("Failed to update document.");
        }
    };

    // Search documents
   // Separate owned and shared documents
const ownedDocuments = documents.filter(
    (doc) => doc.role === 'owner' || doc.isOwner === true
);

const sharedDocuments = documents.filter(
    (doc) => doc.role === 'editor' || doc.role === 'viewer'
);

// Apply search to both categories
const filterBySearch = (docs) => {
    return docs.filter((doc) => {
        const searchText = search.toLowerCase();

        return (
            doc.title.toLowerCase().includes(searchText) ||
            (doc.description || "").toLowerCase().includes(searchText)
        );
    });
};

const filteredOwnedDocuments = filterBySearch(ownedDocuments);
const filteredSharedDocuments = filterBySearch(sharedDocuments);

   return selectedDocumentId ? (
    <Suspense
        fallback={
            <div className="flex min-h-screen items-center justify-center bg-slate-50">
                <p className="text-lg font-medium text-indigo-600">
                    Loading Document Editor...
                </p>
            </div>
        }
    >
        <DocumentEditor
            documentId={selectedDocumentId}
            onBack={() => setSelectedDocumentId(null)}
            user={user}
            onLogout={onLogout}
        />
    </Suspense>
) : (

        <div className="min-h-screen bg-slate-50">

            <Navbar user={user} onLogout={onLogout} />

           <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">

                {/* Dashboard Header */}
                <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

                    <div>
                        <p className="mb-2 text-sm font-medium text-indigo-600">
                            WORKSPACE
                        </p>

                       <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                            My Documents
                        </h1>

                        <p className="mt-2 text-slate-500">
                            Create, manage and organize your documents.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">

                        <div className="rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-sm">
                            <p className="text-sm text-slate-500">
                                Total Documents
                            </p>

                            <p className="text-2xl font-bold text-slate-900">
                                {documents.length}
                            </p>
                        </div>

                        <button
                            onClick={openCreateModal}
                            className="rounded-xl bg-indigo-600 px-5 py-3 font-medium text-white shadow-sm transition hover:bg-indigo-700"
                        >
                            + New Document
                        </button>

                    </div>

                </div>

                {/* Search Section */}
                <div className="mb-8">
                    <SearchBar
                        search={search}
                        setSearch={setSearch}
                    />
                </div>

                {/* Create Document Modal */}
                {isCreateModalOpen && (

                    <div
                        onClick={closeCreateModal}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
                    >

                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
                        >

                            <div className="mb-6 flex items-center justify-between">

                                <div>
                                    <h2 className="text-xl font-bold text-slate-900">
                                        Create New Document
                                    </h2>

                                    <p className="mt-1 text-sm text-slate-500">
                                        Start writing something new.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={closeCreateModal}
                                    className="rounded-lg px-3 py-2 text-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                >
                                    ×
                                </button>

                            </div>

                            <form
                                onSubmit={handleCreateDocument}
                                className="flex flex-col gap-4"
                            >

                                <input
                                    type="text"
                                    placeholder="Enter document title"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                                />

                                <textarea
                                    placeholder="Enter document description"
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    rows="4"
                                    className="w-full resize-y rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                                />

                                <div className="flex justify-end gap-3">

                                    <button
                                        type="button"
                                        onClick={closeCreateModal}
                                        disabled={creating}
                                        className="rounded-lg border border-slate-300 px-5 py-2.5 font-medium text-slate-700 hover:bg-slate-50"
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        disabled={creating}
                                        className="rounded-lg bg-indigo-600 px-5 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                                    >
                                        {creating ? "Creating..." : "Create"}
                                    </button>

                                </div>

                            </form>

                        </div>

                    </div>

                )}

                {/* Edit Document Modal */}
                {editId && (

                    <div
                        onClick={closeEditModal}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
                    >

                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
                        >

                            <div className="mb-6 flex items-center justify-between">

                                <div>
                                    <h2 className="text-xl font-bold text-slate-900">
                                        Edit Document
                                    </h2>

                                    <p className="mt-1 text-sm text-slate-500">
                                        Update your document details.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={closeEditModal}
                                    className="rounded-lg px-3 py-2 text-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                >
                                    ×
                                </button>

                            </div>

                            <form
                                onSubmit={handleUpdateDocument}
                                className="flex flex-col gap-4"
                            >

                                <input
                                    type="text"
                                    value={editTitle}
                                    onChange={(e) => setEditTitle(e.target.value)}
                                    placeholder="Document title"
                                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                                />

                                <textarea
                                    value={editDescription}
                                    onChange={(e) => setEditDescription(e.target.value)}
                                    placeholder="Document description"
                                    rows="4"
                                    className="w-full resize-y rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                                />

                                <div className="flex justify-end gap-3">

                                    <button
                                        type="button"
                                        onClick={closeEditModal}
                                        className="rounded-lg border border-slate-300 px-5 py-2.5 font-medium text-slate-700 hover:bg-slate-50"
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        className="rounded-lg bg-indigo-600 px-5 py-2.5 font-medium text-white hover:bg-indigo-700"
                                    >
                                        Save Changes
                                    </button>

                                </div>

                            </form>

                        </div>

                    </div>

                )}

                {/* Documents Section */}
                
{/* My Documents Section */}
<section className="mb-12">

    <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold text-slate-900">
            My Documents
        </h2>

        <span className="text-sm text-slate-500">
            {filteredOwnedDocuments.length} documents
        </span>
    </div>

    {loading ? (
        <p className="py-8 text-center text-slate-500">
            Loading documents...
        </p>
    ) : error ? (
        <p className="rounded-lg bg-red-50 p-4 text-red-600">
            {error}
        </p>
    ) : filteredOwnedDocuments.length > 0 ? (

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">

            {filteredOwnedDocuments.map((doc) => (
                <DocumentCard
                    key={doc._id}
                    id={doc._id}
                    title={doc.title}
                    description={doc.description}
                    date={new Date(doc.updatedAt).toLocaleDateString()}
                    role="owner"
                    onDelete={handleDeleteDocument}
                    onEdit={handleEditDocument}
                    onOpen={handleOpenDocument}
                />
            ))}

        </div>

    ) : (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
            {search ? "No matching owned documents." : "You haven't created any documents yet."}
        </p>
    )}

</section>


{/* Shared with Me Section */}
<section>

    <div className="mb-5 flex items-center justify-between">

        <h2 className="text-xl font-semibold text-slate-900">
            Shared with Me
        </h2>

        <span className="text-sm text-slate-500">
            {filteredSharedDocuments.length} documents
        </span>

    </div>

    {!loading && !error && (

        filteredSharedDocuments.length > 0 ? (

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">

                {filteredSharedDocuments.map((doc) => (

                    <DocumentCard
                        key={doc._id}
                        id={doc._id}
                        title={doc.title}
                        description={doc.description}
                        date={new Date(doc.updatedAt).toLocaleDateString()}
                        role={doc.role}
                        onOpen={handleOpenDocument}
                    />

                ))}

            </div>

        ) : (

            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
                {search ? "No matching shared documents." : "No documents have been shared with you yet."}
            </p>

        )

    )}

</section>


            </main>

        </div>
    );
}

export default Dashboard;
