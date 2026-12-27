import * as Y from 'yjs';

const ydoc1 = new Y.Doc();
const ydoc2 = new Y.Doc();

const text1 = ydoc1.getText('content');
const text2 = ydoc2.getText('content');

// Automatically send User A's updates to User B
ydoc1.on('update', (update) => {
    Y.applyUpdate(ydoc2, update);
});

// Automatically send User B's updates to User A
ydoc2.on('update', (update) => {
    Y.applyUpdate(ydoc1, update);
});

// User A types
text1.insert(0, 'Hello');

// User B types
text2.insert(5, ' CollabDocs');

// Display both documents
console.log('User A:', text1.toString());
console.log('User B:', text2.toString());