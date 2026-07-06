import { User, Sparkles } from 'lucide-react';

export default function ChatMessage({ message, onCitationClick, streaming }) {
  const isUser = message.role === 'user';

  const parts = splitOnCitationMarkers(message.content);

  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
          isUser ? 'bg-ink-800 text-white' : 'bg-moss-600 text-white'
        }`}
      >
        {isUser ? <User className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
      </div>

      <div className={`max-w-[75%] rounded-lg px-4 py-2.5 text-sm leading-relaxed ${
        isUser ? 'bg-ink-800 text-white' : 'card'
      }`}
      >
        {message.content === '' && streaming ? (
          <span className="flex items-center gap-1 text-ink-400">
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-400 [animation-delay:-0.3s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-400 [animation-delay:-0.15s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-400" />
          </span>
        ) : (
          <p className="whitespace-pre-wrap">
            {parts.map((part, i) =>
              part.type === 'text' ? (
                <span key={i}>{part.value}</span>
              ) : (
                <button
                  key={i}
                  onClick={() => onCitationClick?.(part.value, message)}
                  className="mx-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded bg-rust-400/20 px-1 font-mono text-[10px] font-medium text-rust-600 align-super hover:bg-rust-400/40"
                >
                  {part.value}
                </button>
              )
            )}
          </p>
        )}
        {streaming && message.content !== '' && (
          <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-moss-500 align-middle" />
        )}
      </div>
    </div>
  );
}

function splitOnCitationMarkers(text) {
  const regex = /\[(\d+)\]/g;
  const parts = [];
  let lastIndex = 0;
  let match;
  // eslint-disable-next-line no-cond-assign
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    parts.push({ type: 'citation', value: parseInt(match[1], 10) });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    parts.push({ type: 'text', value: text.slice(lastIndex) });
  }
  return parts;
}
