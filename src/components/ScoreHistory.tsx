import { useEffect, useState } from 'react';
import { api } from '../lib/api';

interface ScoreRow {
  id: number;
  score: number;
  played_at: number;
}

interface MeResponse {
  scores: ScoreRow[];
  best: number | null;
  user: { id: number; username: string };
}

export function ScoreHistory({ refreshKey }: { refreshKey: number }) {
  const [data, setData] = useState<MeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<MeResponse>('/scores/me')
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'failed to load');
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  if (error) return <div className="text-sm text-red-600 mb-4">{error}</div>;
  if (!data) return null;

  const recent = data.scores.slice(0, 5);

  return (
    <div className="mb-6 p-4 bg-amber-100/80 rounded-lg border border-amber-300 max-w-md mx-auto w-full">
      <div className="flex items-center justify-between mb-2">
        <span className="text-amber-900">Best score</span>
        <span
          className={
            data.best != null && data.best > 0
              ? 'text-green-700'
              : data.best != null && data.best < 0
              ? 'text-red-600'
              : 'text-amber-700'
          }
        >
          {data.best != null
            ? data.best >= 0
              ? `+$${data.best}`
              : `-$${Math.abs(data.best)}`
            : '—'}
        </span>
      </div>
      {recent.length > 0 ? (
        <div>
          <div className="text-xs text-amber-700 mb-1">Recent plays</div>
          <ul className="text-sm space-y-0.5">
            {recent.map((s) => (
              <li key={s.id} className="flex justify-between">
                <span className="text-amber-800">
                  {new Date(s.played_at * 1000).toLocaleString()}
                </span>
                <span
                  className={
                    s.score > 0
                      ? 'text-green-700'
                      : s.score === 0
                      ? 'text-amber-700'
                      : 'text-red-600'
                  }
                >
                  {s.score >= 0 ? `+$${s.score}` : `-$${Math.abs(s.score)}`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="text-xs text-amber-700">No plays yet — finish a game to record your first score.</div>
      )}
    </div>
  );
}
