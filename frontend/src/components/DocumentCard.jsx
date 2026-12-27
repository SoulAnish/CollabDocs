
function DocumentCard({
    id,
    title,
    description,
    date,
    role,
    onDelete,
    onEdit,
    onOpen
}) {

    const isOwner = role === 'owner';

    return (

        <div className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg">

            {/* Card Header */}
            <div className="mb-5 flex items-center justify-between">

                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-2xl">
                    📄
                </div>

                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">
                    {role === 'owner' ? 'Owner' : role === 'editor' ? 'Editor' : 'Viewer'}
                </span>

            </div>

            {/* Document Information */}
            <div className="mb-6">

                <h3 className="mb-2 truncate text-lg font-semibold text-slate-900">
                    {title}
                </h3>

                <p className="min-h-10 text-sm leading-5 text-slate-500">
                    {description || "No description added yet."}
                </p>

            </div>

            {/* Card Footer */}
            <div className="flex flex-col gap-4 border-t border-slate-100 pt-4">

                <p className="text-xs text-slate-400">
                    Last edited: {date}
                </p>

                <div className="flex flex-wrap gap-2">

                    <button
                        onClick={() => onOpen(id)}
                        className="flex-1 rounded-lg bg-green-50 px-3 py-2 text-sm font-medium text-green-600 transition hover:bg-green-100"
                    >
                        Open
                    </button>

                    {isOwner && (
                        <>
                            <button
                                onClick={() => onEdit({
                                    id,
                                    title,
                                    description
                                })}
                                className="flex-1 rounded-lg bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-600 transition hover:bg-indigo-100"
                            >
                                Edit
                            </button>

                            <button
                                onClick={() => onDelete(id)}
                                className="flex-1 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-100"
                            >
                                Delete
                            </button>
                        </>
                    )}

                </div>

            </div>

        </div>

    );
}

export default DocumentCard;
