import { useState } from 'react';
import { Search, Loader2, FileText } from 'lucide-react';
import api from '../services/api';

export default function SearchPanel({ workspaceId, scopedDocId }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleSearch(e) {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.post(`/workspaces/${workspaceId}/search`, {
        query: query.trim(),
        documentId: scopedDocId || undefined,
      });
      setResults(res.data.results);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Search failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-full flex-col p-6">
      <div className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto">
        <h2 className="mb-1 font-display text-xl font-semibold text-ink-900">Semantic search</h2>
        <p className="mb-4 text-sm text-ink-400">
          Search across chunk embeddings directly — separate from chat, ranked purely by relevance.
        </p>

        <form onSubmit={handleSearch} className="mb-6 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input
              className="input-field pl-9"
              placeholder="e.g. quarterly revenue growth drivers"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary shrink-0">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}
          </button>
        </form>

        {error && <p className="mb-4 rounded-md bg-rust-400/10 px-3 py-2 text-sm text-rust-600">{error}</p>}

        {results === null && !loading && (
          <p className="text-center text-sm text-ink-400">Results will show ranked chunks with relevance scores.</p>
        )}

        {results && results.length === 0 && (
          <p className="text-center text-sm text-ink-400">No matching chunks found. Try a different query.</p>
        )}

        <ul className="space-y-3">
          {results?.map((r) => (
            <li key={r.chunkId} className="card p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5 text-xs text-ink-400">
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{r.documentName}</span>
                  {r.page && <span className="font-mono">· p.{r.page}</span>}
                </div>
                <span className="shrink-0 rounded bg-moss-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-moss-700">
                  {(r.score * 100).toFixed(1)}% match
                </span>
              </div>
              <p className="text-sm leading-relaxed text-ink-600">{r.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
