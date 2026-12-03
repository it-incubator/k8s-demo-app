import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Diagram, type DiagramHandle } from './Diagram';
import type { Hello, LogEntry, PodInfo, PodsResponse } from './types';

const FRONT_VERSION = import.meta.env.VITE_APP_VERSION ?? 'dev';
const LOG_SIZE = 8;

async function fetchHello(): Promise<Hello> {
  const res = await fetch('/api/hello');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fetchPods(): Promise<PodsResponse> {
  const res = await fetch('/api/pods');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function App() {
  const diagram = useRef<DiagramHandle>(null);
  const nextId = useRef(1);

  const [data, setData] = useState<Hello | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [auto, setAuto] = useState(true);
  const [pods, setPods] = useState<PodsResponse>({ inCluster: false, pods: [] });
  const [seen, setSeen] = useState<Record<string, PodInfo>>({}); // fallback outside Kubernetes
  const [hits, setHits] = useState<Record<string, number>>({});
  const [log, setLog] = useState<LogEntry[]>([]);

  // Which Pods exist right now (polled): new, ready and terminating ones all show up on the diagram
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      try {
        const body = await fetchPods();
        if (!stop) setPods(body);
      } catch {
        // keep the previous picture; the request log shows whether the backend is alive
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, []);

  const send = useCallback(() => {
    const started = performance.now();
    const request = fetchHello();
    const entry = (extra: Partial<LogEntry>): LogEntry => ({
      id: nextId.current++,
      time: new Date().toLocaleTimeString('ru-RU'),
      ms: Math.round(performance.now() - started),
      ...extra,
    });

    request.then(
      (body) => {
        setData(body);
        setError(null);
        setLog((prev) => [entry({ pod: body.pod, node: body.node, version: body.version }), ...prev].slice(0, LOG_SIZE));
        setSeen((prev) => ({
          ...prev,
          [body.pod]: {
            name: body.pod,
            app: 'back',
            node: body.node,
            phase: 'Running',
            ready: true,
            terminating: false,
            version: body.version,
          },
        }));
      },
      (e: unknown) => {
        const message = e instanceof Error ? e.message : String(e);
        setError(message);
        setLog((prev) => [entry({ error: message }), ...prev].slice(0, LOG_SIZE));
      },
    );

    diagram.current?.send(request);
  }, []);

  useEffect(() => {
    send();
    if (!auto) return;
    const id = setInterval(send, 1500);
    return () => clearInterval(id);
  }, [auto, send]);

  const onArrive = useCallback((pod: string) => {
    setHits((prev) => ({ ...prev, [pod]: (prev[pod] ?? 0) + 1 }));
  }, []);

  // In the cluster: the real Pod list from the Kubernetes API. Outside it: only the Pods that have answered.
  const shownPods = useMemo(() => (pods.inCluster ? pods.pods : Object.values(seen)), [pods, seen]);

  return (
    <main className="page">
      <header>
        <h1>☸️ Kubernetes demo</h1>
        <p className="muted">
          Frontend: {FRONT_VERSION} · Backend: {data?.version ?? '—'}
        </p>
      </header>

      {pods.error && <p className="error">Список Pod'ов недоступен: {pods.error}</p>}
      {!pods.inCluster && (
        <p className="muted">Запущено вне Kubernetes: на диаграмме только Pod'ы, которые уже ответили.</p>
      )}

      <Diagram ref={diagram} pods={shownPods} hits={hits} onArrive={onArrive} />

      <div className="actions">
        <button onClick={send}>Отправить запрос</button>
        <label>
          <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> каждые 1,5 с
        </label>
      </div>

      {error && <p className="error">Бэкенд не отвечает: {error}</p>}

      <div className="panels">
        <section className="panel">
          <h2>Лог запросов</h2>
          <ul className="log">
            {log.length === 0 && <li className="muted">Запросов пока не было</li>}
            {log.map((item) => (
              <li key={item.id} className={item.error ? 'bad' : ''}>
                <span className="time">{item.time}</span>
                {item.error ? (
                  <span className="msg">ошибка: {item.error}</span>
                ) : (
                  <>
                    <span className="msg">
                      <b>{item.pod?.split('-').pop()}</b> · {item.node ?? '—'}
                    </span>
                    <span className="tag">{item.version}</span>
                  </>
                )}
                <span className="ms">{item.ms} мс</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <h2>Ответ бэкенда</h2>
          {data ? (
            <dl>
              <dt>Pod</dt>
              <dd>{data.pod}</dd>
              <dt>Сервер</dt>
              <dd>{data.node ?? '—'}</dd>
              <dt>ConfigMap: APP_MODE</dt>
              <dd>{data.mode ?? '—'}</dd>
              <dt>Secret: API_KEY</dt>
              <dd>{data.apiKey ?? '—'}</dd>
            </dl>
          ) : (
            <p className="muted">Ждём ответа…</p>
          )}
        </section>
      </div>
    </main>
  );
}
