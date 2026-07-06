import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Send, MessageSquareText, Search as SearchIcon, Users, Loader2 } from 'lucide-react';
import api from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';
import DocumentUpload from '../components/DocumentUpload';
import ChatMessage from '../components/ChatMessage';
import CitationDrawer from '../components/CitationDrawer';
import SearchPanel from '../components/SearchPanel';

export default function WorkspaceDetail() {
  const { id: workspaceId } = useParams();

  const [documents, setDocuments] = useState([]);
  const [docsLoaded, setDocsLoaded] = useState(false);
  const [messages, setMessages] = useState([]);
  const [messagesLoaded, setMessagesLoaded] = useState(false);
  const [scopedDocId, setScopedDocId] = useState(null);
  const [activeTab, setActiveTab] = useState('chat');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [streamingId, setStreamingId] = useState(null);
  const [viewers, setViewers] = useState([]);
  const [activeCitation, setActiveCitation] = useState(null);
  const [loadError, setLoadError] = useState(null);

  const scrollRef = useRef(null);
const loadDocuments = useCallback(async () => {
  const res = await api.get(`/workspaces/${workspaceId}/documents`);
  setDocuments(res.data.documents);
}, [workspaceId]);
  // --- Initial data load ---
  useEffect(() => {
  let cancelled = false;

  async function fetchData() {
    try {
      const docs = await api.get(`/workspaces/${workspaceId}/documents`);
      if (!cancelled) {
        setDocuments(docs.data.documents);
        setDocsLoaded(true);
      }

      const msgs = await api.get(`/workspaces/${workspaceId}/messages`);
      if (!cancelled) {
        setMessages(msgs.data.messages);
        setMessagesLoaded(true);
      }
    } catch (err) {
      if (!cancelled) {
        setLoadError("Could not load data.");
      }
    }
  }

  fetchData();

  return () => {
    cancelled = true;
  };
}, [workspaceId]);

  // --- Socket lifecycle ---
  useEffect(() => {
    const socket = connectSocket();
    socket.emit('workspace:join', workspaceId);

    function handleDocStatus({ documentId, status, errorMessage }) {
      setDocuments((prev) => prev.map((d) => (d._id === documentId ? { ...d, status, errorMessage } : d)));
    }

    function handleToken({ messageId, token }) {
      setMessages((prev) =>
        prev.map((m) => (m._id === messageId ? { ...m, content: m.content + token } : m))
      );
    }

    function handleDone({ messageId, citations, tokensUsed }) {
      setMessages((prev) => prev.map((m) => (m._id === messageId ? { ...m, citations, tokensUsed } : m)));
      setStreamingId((current) => (current === messageId ? null : current));
    }

    function handleError({ messageId }) {
      setMessages((prev) =>
        prev.map((m) =>
          m._id === messageId ? { ...m, content: m.content || 'Sorry, something went wrong generating a reply.' } : m
        )
      );
      setStreamingId((current) => (current === messageId ? null : current));
    }

    function handlePresence({ viewers: v }) {
      setViewers(v);
    }

    socket.on('document:status', handleDocStatus);
    socket.on('chat:token', handleToken);
    socket.on('chat:done', handleDone);
    socket.on('chat:error', handleError);
    socket.on('workspace:presence', handlePresence);

    return () => {
      socket.emit('workspace:leave', workspaceId);
      socket.off('document:status', handleDocStatus);
      socket.off('chat:token', handleToken);
      socket.off('chat:done', handleDone);
      socket.off('chat:error', handleError);
      socket.off('workspace:presence', handlePresence);
      disconnectSocket();
    };
  }, [workspaceId]);
  useEffect(() => {
  const processing = documents.some(doc => doc.status === "processing");

  if (!processing) return;

  const interval = setInterval(async () => {
    try {
      const res = await api.get(`/workspaces/${workspaceId}/documents`);
      setDocuments(res.data.documents);
    } catch (err) {
      console.error(err);
    }
  }, 3000);

  return () => clearInterval(interval);
}, [documents, workspaceId]);


  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const handleUploaded = useCallback((doc) => setDocuments((prev) => [doc, ...prev]), []);
  const handleDeleted = useCallback(
    (docId) => {
      setDocuments((prev) => prev.filter((d) => d._id !== docId));
      if (scopedDocId === docId) setScopedDocId(null);
    },
    [scopedDocId]
  );

  async function handleSend(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;

    setSending(true);
    setInput('');

    const optimisticUser = {
      _id: `temp-user-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await api.post(`/workspaces/${workspaceId}/chat`, {
        message: text,
        documentId: scopedDocId || undefined,
      });
      const assistantPlaceholder = {
        _id: res.data.messageId,
        role: 'assistant',
        content: '',
        citations: [],
      };
      setMessages((prev) => [...prev, assistantPlaceholder]);
      setStreamingId(res.data.messageId);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          _id: `temp-error-${Date.now()}`,
          role: 'assistant',
          content: err.response?.data?.error?.message || 'Failed to send message. Please try again.',
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function openCitation(marker, message) {
    const citation = message.citations?.find((c) => c.marker === marker);
    if (citation) setActiveCitation(citation);
  }

  const readyDocs = documents.filter((d) => d.status === 'ready');

  return (
    <div className="flex h-full">
      {/* Documents sidebar */}
      <div className="flex w-72 shrink-0 flex-col border-r border-ink-100 bg-surface">
        <div className="flex items-center gap-2 border-b border-ink-100 p-4">
          <Link to="/workspaces" className="rounded-md p-1 text-ink-400 hover:bg-ink-50">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink-800">Documents</p>
            <p className="text-xs text-ink-400">{readyDocs.length} ready</p>
          </div>
        </div>
        {docsLoaded ? (
          <DocumentUpload
            workspaceId={workspaceId}
            documents={documents}
            onUploaded={handleUploaded}
            onDeleted={handleDeleted}
            scopedDocId={scopedDocId}
            onScopeChange={setScopedDocId}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-ink-400" />
          </div>
        )}
      </div>

      {/* Main panel */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-ink-100 bg-surface px-5 py-3">
          <div className="flex gap-1">
            <button
              onClick={() => setActiveTab('chat')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${
                activeTab === 'chat' ? 'bg-moss-100 text-moss-700' : 'text-ink-400 hover:bg-ink-50'
              }`}
            >
              <MessageSquareText className="h-3.5 w-3.5" />
              Chat
            </button>
            <button
              onClick={() => setActiveTab('search')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${
                activeTab === 'search' ? 'bg-moss-100 text-moss-700' : 'text-ink-400 hover:bg-ink-50'
              }`}
            >
              <SearchIcon className="h-3.5 w-3.5" />
              Search
            </button>
          </div>

          {viewers.length > 1 && (
            <div className="flex items-center gap-1.5 rounded-full bg-ink-50 px-2.5 py-1 text-xs text-ink-400">
              <Users className="h-3.5 w-3.5" />
              {viewers.length} viewing
            </div>
          )}
        </div>

        {activeTab === 'chat' ? (
          <>
            <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-6">
              {loadError && <p className="rounded-md bg-rust-400/10 px-3 py-2 text-sm text-rust-600">{loadError}</p>}

              {messagesLoaded && messages.length === 0 && (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <MessageSquareText className="mb-2 h-8 w-8 text-ink-400" />
                  <p className="font-medium text-ink-800">Ask a question about your documents</p>
                  <p className="max-w-xs text-sm text-ink-400">
                    {readyDocs.length === 0
                      ? 'Upload a document first, then ask anything about its content.'
                      : 'Answers are grounded only in your uploaded documents, with citations.'}
                  </p>
                </div>
              )}

              {messages.map((m) => (
                <ChatMessage key={m._id} message={m} onCitationClick={openCitation} streaming={streamingId === m._id} />
              ))}
            </div>

            <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-ink-100 bg-surface p-4">
              <input
                className="input-field"
                placeholder={readyDocs.length === 0 ? 'Upload a document to start chatting…' : 'Ask about your documents…'}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={readyDocs.length === 0}
              />
              <button
                type="submit"
                disabled={!input.trim() || sending || readyDocs.length === 0}
                className="btn-primary shrink-0 px-3"
                aria-label="Send"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </>
        ) : (
          <SearchPanel workspaceId={workspaceId} scopedDocId={scopedDocId} />
        )}
      </div>

      <CitationDrawer citation={activeCitation} onClose={() => setActiveCitation(null)} />
    </div>
  );
}
