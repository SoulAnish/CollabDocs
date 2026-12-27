
function SearchBar({ search, setSearch }) {

    return (

        <div className="relative w-full max-w-xl">

            {/* Search Icon */}
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">

                <svg
                    className="h-5 w-5 text-slate-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <circle cx="11" cy="11" r="7" strokeWidth="2" />

                    <path
                        strokeLinecap="round"
                        strokeWidth="2"
                        d="m20 20-4-4"
                    />

                </svg>

            </div>

            {/* Search Input */}
            <input
                type="text"
                placeholder="Search by title or description..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-12 pr-12 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            />

            {/* Clear Search Button */}
            {search && (

                <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute inset-y-0 right-0 flex items-center px-4 text-lg text-slate-400 transition hover:text-slate-700"
                >
                    ×
                </button>

            )}

        </div>

    );
}

export default SearchBar;
