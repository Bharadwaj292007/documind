import { useEffect, useState } from 'react';
import { Gauge, Coins, MessageSquare, TrendingUp } from 'lucide-react';
import api from '../services/api';

export default function Usage() {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    api
      .get('/usage/me')
      .then((res) => {
        setData(res.data);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, []);

  return (
    <div className="h-full overflow-y-auto p-8">
      <div className="mx-auto w-full max-w-3xl">
        <div className="mb-6 flex items-center gap-2">
          <Gauge className="h-5 w-5 text-moss-600" />
          <h1 className="font-display text-2xl font-semibold text-ink-900">Usage this month</h1>
        </div>

        {status === 'loading' && (
          <div className="grid grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card h-24 animate-pulse" />
            ))}
          </div>
        )}

        {status === 'error' && (
          <div className="rounded-md bg-rust-400/10 px-4 py-3 text-sm text-rust-600">
            Couldn't load usage data. Try refreshing.
          </div>
        )}

        {status === 'ready' && data && (
          <>
            <div className="mb-6 grid grid-cols-3 gap-4">
              <StatCard
                icon={MessageSquare}
                label="Requests"
                value={data.totals.requestCount.toLocaleString()}
              />
              <StatCard
                icon={TrendingUp}
                label="Tokens used"
                value={(data.totals.inputTokens + data.totals.outputTokens).toLocaleString()}
              />
              <StatCard
                icon={Coins}
                label="Est. cost"
                value={`$${data.totals.estimatedCostUsd.toFixed(2)}`}
              />
            </div>

            <div className="card p-5">
              <h2 className="mb-3 text-sm font-semibold text-ink-800">Daily breakdown</h2>
              {data.daily.length === 0 ? (
                <p className="text-sm text-ink-400">No usage recorded yet this month. Start a chat to see data here.</p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-ink-100 text-xs uppercase tracking-wide text-ink-400">
                      <th className="pb-2 font-medium">Date</th>
                      <th className="pb-2 font-medium">Requests</th>
                      <th className="pb-2 font-medium">Input tokens</th>
                      <th className="pb-2 font-medium">Output tokens</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono text-xs">
                    {data.daily.map((d) => (
                      <tr key={d.date} className="border-b border-ink-50 last:border-0">
                        <td className="py-2 text-ink-600">{d.date}</td>
                        <td className="py-2 text-ink-600">{d.requestCount}</td>
                        <td className="py-2 text-ink-600">{d.inputTokens.toLocaleString()}</td>
                        <td className="py-2 text-ink-600">{d.outputTokens.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value }) {
  return (
    <div className="card p-4">
      <Icon className="mb-2 h-4 w-4 text-moss-600" />
      <p className="font-display text-2xl font-semibold text-ink-900">{value}</p>
      <p className="text-xs text-ink-400">{label}</p>
    </div>
  );
}
