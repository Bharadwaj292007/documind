import { X, FileText } from 'lucide-react';

export default function CitationDrawer({ citation, onClose }) {
  if (!citation) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div className="absolute inset-0 bg-ink-900/20" onClick={onClose} />
      <aside className="card relative z-10 flex h-full w-full max-w-sm flex-col rounded-none border-l p-5 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-rust-400/20 font-mono text-xs font-medium text-rust-600">
              {citation.marker}
            </span>
            <h2 className="font-display text-lg font-semibold text-ink-900">Source</h2>
          </div>
          <button onClick={onClose} className="rounded-md p-1.5 text-ink-400 hover:bg-ink-50" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 flex items-center gap-2 rounded-md bg-paper px-3 py-2 text-sm">
          <FileText className="h-4 w-4 shrink-0 text-ink-400" />
          <div className="min-w-0">
            <p className="truncate font-medium text-ink-800">{citation.documentName}</p>
            {citation.page && <p className="font-mono text-xs text-ink-400">Page {citation.page}</p>}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto rounded-md border border-ink-100 bg-paper p-4">
          <p className="text-sm leading-relaxed text-ink-600">{citation.snippet || citation.text}</p>
        </div>
      </aside>
    </div>
  );
}
