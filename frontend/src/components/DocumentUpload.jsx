import { useCallback, useRef, useState } from 'react';
import { FileText, Upload, Loader2, CheckCircle2, XCircle, Trash2 } from 'lucide-react';
import api from '../services/api';

const STATUS_CONFIG = {
  processing: { icon: Loader2, label: 'Processing…', className: 'text-rust-500 animate-spin' },
  ready: { icon: CheckCircle2, label: 'Ready', className: 'text-moss-500' },
  failed: { icon: XCircle, label: 'Failed', className: 'text-rust-600' },
};

export default function DocumentUpload({ workspaceId, documents, onUploaded, onDeleted, scopedDocId, onScopeChange }) {
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [dragOver, setDragOver] = useState(false);

  const uploadFile = useCallback(
    async (file) => {
      setError(null);
      setUploading(true);
      try {
        const formData = new FormData();
        formData.append('file', file);
        const res = await api.post(`/workspaces/${workspaceId}/documents`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        onUploaded(res.data.document);
      } catch (err) {
        setError(err.response?.data?.error?.message || 'Upload failed. Please try a PDF, DOCX, or TXT file under 20MB.');
      } finally {
        setUploading(false);
      }
    },
    [workspaceId, onUploaded]
  );

  function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
    e.target.value = '';
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) uploadFile(file);
  }

  async function handleDelete(docId) {
    await api.delete(`/documents/${docId}`);
    onDeleted(docId);
  }

  return (
    <div className="flex h-full flex-col">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`m-3 flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
          dragOver ? 'border-moss-500 bg-moss-50' : 'border-ink-100 hover:border-moss-400'
        }`}
      >
        <input ref={fileInputRef} type="file" accept=".pdf,.txt,.docx" className="hidden" onChange={handleFileSelect} />
        {uploading ? (
          <Loader2 className="h-5 w-5 animate-spin text-moss-500" />
        ) : (
          <Upload className="h-5 w-5 text-ink-400" />
        )}
        <p className="text-xs text-ink-400">
          <span className="font-medium text-moss-600">Click to upload</span> or drag a file
        </p>
        <p className="font-mono text-[10px] uppercase tracking-wide text-ink-400">PDF · DOCX · TXT · max 20MB</p>
      </div>

      {error && <p className="mx-3 mb-2 rounded-md bg-rust-400/10 px-3 py-2 text-xs text-rust-600">{error}</p>}

      <div className="flex-1 overflow-y-auto px-3 pb-3">
        {documents.length === 0 ? (
          <p className="px-1 py-4 text-center text-xs text-ink-400">No documents yet. Upload one to get started.</p>
        ) : (
          <ul className="space-y-1.5">
            <li>
              <button
                onClick={() => onScopeChange(null)}
                className={`w-full rounded-md px-2.5 py-1.5 text-left text-xs font-medium ${
                  !scopedDocId ? 'bg-moss-100 text-moss-700' : 'text-ink-400 hover:bg-ink-50'
                }`}
              >
                All documents
              </button>
            </li>
            {documents.map((doc) => {
              const config = STATUS_CONFIG[doc.status] || STATUS_CONFIG.processing;
              const StatusIcon = config.icon;
              const isScoped = scopedDocId === doc._id;
              return (
                <li
                  key={doc._id}
                  className={`group flex items-center gap-2 rounded-md px-2.5 py-2 text-sm ${
                    isScoped ? 'bg-moss-100' : 'hover:bg-ink-50'
                  }`}
                >
                  <FileText className="h-4 w-4 shrink-0 text-ink-400" />
                  <button
                    onClick={() => doc.status === 'ready' && onScopeChange(doc._id)}
                    disabled={doc.status !== 'ready'}
                    className="min-w-0 flex-1 text-left disabled:cursor-not-allowed"
                    title={doc.originalName}
                  >
                    <p className="truncate text-ink-800">{doc.originalName}</p>
                    <span className={`flex items-center gap-1 text-[10px] ${config.className.split(' ')[0]}`}>
                      <StatusIcon className={`h-3 w-3 ${doc.status === 'processing' ? 'animate-spin' : ''}`} />
                      {doc.status === 'failed' && doc.errorMessage ? doc.errorMessage.slice(0, 40) : config.label}
                    </span>
                  </button>
                  <button
                    onClick={() => handleDelete(doc._id)}
                    className="shrink-0 rounded p-1 text-ink-400 opacity-0 hover:bg-rust-400/10 hover:text-rust-600 group-hover:opacity-100"
                    aria-label={`Delete ${doc.originalName}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
