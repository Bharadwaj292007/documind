import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, FolderOpen, Pencil, Trash2, X, Check } from 'lucide-react';
import { useWorkspaceStore } from '../store/workspaceStore';

export default function Workspaces() {
  const { workspaces, status, error, fetchWorkspaces, createWorkspace, renameWorkspace, deleteWorkspace } =
    useWorkspaceStore();
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');

  useEffect(() => {
    fetchWorkspaces();
  }, [fetchWorkspaces]);

  async function handleCreate(e) {
    e.preventDefault();
    if (!newName.trim()) return;
    await createWorkspace(newName.trim());
    setNewName('');
    setCreating(false);
  }

  async function handleRename(id) {
    if (!editName.trim()) return;
    await renameWorkspace(id, editName.trim());
    setEditingId(null);
  }

  async function handleDelete(id, name) {
    if (window.confirm(`Delete "${name}"? This removes all its documents and chat history.`)) {
      await deleteWorkspace(id);
    }
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto p-8">
      <div className="mx-auto w-full max-w-3xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl font-semibold text-ink-900">Workspaces</h1>
            <p className="text-sm text-ink-400">Each workspace keeps its own documents and chat history.</p>
          </div>
          <button onClick={() => setCreating(true)} className="btn-primary">
            <Plus className="h-4 w-4" />
            New workspace
          </button>
        </div>

        {creating && (
          <form onSubmit={handleCreate} className="card mb-6 flex items-center gap-2 p-3">
            <input
              autoFocus
              className="input-field"
              placeholder="e.g. Q3 Market Research"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <button type="submit" className="btn-primary shrink-0">
              Create
            </button>
            <button
              type="button"
              onClick={() => {
                setCreating(false);
                setNewName('');
              }}
              className="btn-secondary shrink-0"
            >
              Cancel
            </button>
          </form>
        )}

        {status === 'loading' && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card h-16 animate-pulse" />
            ))}
          </div>
        )}

        {status === 'error' && (
          <div className="rounded-md bg-rust-400/10 px-4 py-3 text-sm text-rust-600">{error}</div>
        )}

        {status === 'ready' && workspaces.length === 0 && !creating && (
          <div className="card flex flex-col items-center gap-3 p-12 text-center">
            <FolderOpen className="h-8 w-8 text-ink-400" />
            <div>
              <p className="font-medium text-ink-800">No workspaces yet</p>
              <p className="text-sm text-ink-400">Create one to start uploading documents and asking questions.</p>
            </div>
            <button onClick={() => setCreating(true)} className="btn-primary mt-1">
              <Plus className="h-4 w-4" />
              New workspace
            </button>
          </div>
        )}

        <ul className="space-y-2">
          {workspaces.map((ws) => (
            <li key={ws._id} className="card flex items-center justify-between gap-3 p-4">
              {editingId === ws._id ? (
                <div className="flex flex-1 items-center gap-2">
                  <input
                    autoFocus
                    className="input-field"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleRename(ws._id)}
                  />
                  <button onClick={() => handleRename(ws._id)} className="btn-secondary px-2.5">
                    <Check className="h-4 w-4" />
                  </button>
                  <button onClick={() => setEditingId(null)} className="btn-secondary px-2.5">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <>
                  <Link to={`/workspaces/${ws._id}`} className="flex-1 min-w-0">
                    <p className="truncate font-medium text-ink-800">{ws.name}</p>
                    <p className="text-xs text-ink-400">Created {new Date(ws.createdAt).toLocaleDateString()}</p>
                  </Link>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => {
                        setEditingId(ws._id);
                        setEditName(ws.name);
                      }}
                      className="rounded-md p-2 text-ink-400 hover:bg-ink-50 hover:text-ink-800"
                      aria-label="Rename workspace"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(ws._id, ws.name)}
                      className="rounded-md p-2 text-ink-400 hover:bg-rust-400/10 hover:text-rust-600"
                      aria-label="Delete workspace"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
