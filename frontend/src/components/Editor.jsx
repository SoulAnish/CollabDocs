import { useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCaret from '@tiptap/extension-collaboration-caret';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';

function Editor({ydoc,provider,user,initialContent,onChange,editable=true,restoreRequest}) {

    const editor = useEditor({
    extensions: [
        StarterKit.configure({
            undoRedo: false,
        }),

        Underline,

        TextAlign.configure({
            types: ['heading', 'paragraph'],
        }),

        Collaboration.configure({
            document: ydoc,
        }),

        CollaborationCaret.configure({
    provider,
    user: {
        name: user?.name || 'Anonymous',
        color: '#6366f1',
         },
         }),
    ],

    editable: editable,

    onUpdate: ({ editor }) => {
        onChange?.(editor.getHTML());
    },

    editorProps: {
        attributes: {
             class: 'min-h-[300px] sm:min-h-[400px] p-3 sm:p-6 outline-none prose max-w-none break-words',
        },
    },
}, [ydoc,editable]);

useEffect(() => {
    if (!editor) return;

    editor.setEditable(editable);

    console.log('Editor editable:', editable);

}, [editor, editable]);



    useEffect(() => {
    if (!editor || !ydoc) return;

    const fragment = ydoc.getXmlFragment('default');

    // Load MongoDB content only if the shared document is empty
    if (fragment.length === 0) {
        editor.commands.setContent(
            initialContent || '<p>Start writing your document here...</p>'
        );
    }

}, [editor, ydoc, initialContent]);

// Restore a previous version into the shared Yjs document
useEffect(() => {
    if (!editor || !restoreRequest) return;

    editor.commands.setContent(
        restoreRequest.content || '<p></p>'
    );

}, [editor, restoreRequest]);


    if (!editor) {
        return null;
    }

    return (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

            {editable && (
                <div>
            {/* Formatting Toolbar */}
           <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-slate-50 p-2 sm:gap-2 sm:p-3">

                {/* Bold */}
                <button
                    onClick={() => editor.chain().focus().toggleBold().run()}
                    className={`rounded px-2 py-2 sm:px-3 font-bold ${
                        editor.isActive('bold')
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'hover:bg-slate-200'
                    }`}
                >
                    B
                </button>

                {/* Italic */}
                <button
                    onClick={() => editor.chain().focus().toggleItalic().run()}
                    className={`rounded px-3 py-2 italic ${
                        editor.isActive('italic')
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'hover:bg-slate-200'
                    }`}
                >
                    I
                </button>

                {/* Underline */}
                <button
                    onClick={() => editor.chain().focus().toggleUnderline().run()}
                    className={`rounded px-3 py-2 underline ${
                        editor.isActive('underline')
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'hover:bg-slate-200'
                    }`}
                >
                    U
                </button>

                <div className="mx-1 h-6 border-l border-slate-300" />

                {/* Headings */}
                {[1, 2, 3].map((level) => (
                    <button
                        key={level}
                        onClick={() =>
                            editor.chain().focus().toggleHeading({ level }).run()
                        }
                        className={`rounded px-3 py-2 text-sm font-semibold ${
                            editor.isActive('heading', { level })
                                ? 'bg-indigo-100 text-indigo-700'
                                : 'hover:bg-slate-200'
                        }`}
                    >
                        H{level}
                    </button>
                ))}

                <div className="mx-1 h-6 border-l border-slate-300" />

                {/* Bullet List */}
                <button
                    onClick={() => editor.chain().focus().toggleBulletList().run()}
                    className={`rounded px-3 py-2 ${
                        editor.isActive('bulletList')
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'hover:bg-slate-200'
                    }`}
                >
                    • List
                </button>

                {/* Numbered List */}
                <button
                    onClick={() => editor.chain().focus().toggleOrderedList().run()}
                    className={`rounded px-3 py-2 ${
                        editor.isActive('orderedList')
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'hover:bg-slate-200'
                    }`}
                >
                    1. List
                </button>

                <div className="mx-1 h-6 border-l border-slate-300" />

                {/* Alignment */}
                <button
                    onClick={() => editor.chain().focus().setTextAlign('left').run()}
                    className="rounded px-3 py-2 hover:bg-slate-200"
                >
                    Left
                </button>

                <button
                    onClick={() => editor.chain().focus().setTextAlign('center').run()}
                    className="rounded px-3 py-2 hover:bg-slate-200"
                >
                    Center
                </button>

                <button
                    onClick={() => editor.chain().focus().setTextAlign('right').run()}
                    className="rounded px-3 py-2 hover:bg-slate-200"
                >
                    Right
                </button>

                <div className="mx-1 h-6 border-l border-slate-300" />

                {/* Undo */}
                <button
                    onClick={() => editor.chain().focus().undo().run()}
                    disabled={!editor.can().undo()}
                    className="rounded px-3 py-2 hover:bg-slate-200 disabled:opacity-40"
                >
                    ↶
                </button>

                {/* Redo */}
                <button
                    onClick={() => editor.chain().focus().redo().run()}
                    disabled={!editor.can().redo()}
                    className="rounded px-3 py-2 hover:bg-slate-200 disabled:opacity-40"
                >
                    ↷
                </button>

            </div>

            </div>
            )}

            {/* Writing Area */}
            <EditorContent editor={editor} />

        </div>
    );
}

export default Editor;
