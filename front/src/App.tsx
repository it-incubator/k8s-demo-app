import { useCallback, useEffect, useState } from 'react';

type Hello = {
  message: string;
  pod: string;
  node: string | null;
  version: string;
  mode: string | null;
  apiKey: string | null;
  time: string;
};

const FRONT_VERSION = import.meta.env.VITE_APP_VERSION ?? 'dev';

export function App() {
  const [data, setData] = useState<Hello | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [auto, setAuto] = useState(true);
  // How many answers each backend Pod has given: shows load balancing
  const [pods, setPods] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/hello');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body: Hello = await res.json();
      setData(body);
      setError(null);
      setPods((prev) => ({ ...prev, [body.pod]: (prev[body.pod] ?? 0) + 1 }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    load();
    if (!auto) return;
    const id = setInterval(load, 1500);
    return () => clearInterval(id);
  }, [auto, load]);

  return (
    <main className="card">
      <h1>☸️ Kubernetes demo</h1>
      <p className="muted">Frontend: версия {FRONT_VERSION}</p>

      {error && <p className="error">Бэкенд не отвечает: {error}</p>}

      {data && (
        <dl>
          <dt>Ответ</dt>
          <dd>{data.message}</dd>
          <dt>Pod бэкенда</dt>
          <dd>{data.pod}</dd>
          <dt>Сервер (node)</dt>
          <dd>{data.node ?? '—'}</dd>
          <dt>Версия бэкенда</dt>
          <dd>{data.version}</dd>
          <dt>ConfigMap: APP_MODE</dt>
          <dd>{data.mode ?? '—'}</dd>
          <dt>Secret: API_KEY</dt>
          <dd>{data.apiKey ?? '—'}</dd>
        </dl>
      )}

      <div className="actions">
        <button onClick={load}>Запросить ещё раз</button>
        <label>
          <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> обновлять
          каждые 1,5 с
        </label>
      </div>

      {Object.keys(pods).length > 0 && (
        <>
          <h2>Кто отвечал</h2>
          <ul className="pods">
            {Object.entries(pods).map(([pod, count]) => (
              <li key={pod}>
                <span>{pod}</span>
                <b>{count}</b>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
