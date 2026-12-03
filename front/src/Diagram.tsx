import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import type { Hello, PodInfo } from './types';

export type DiagramHandle = {
  /** Animates a request on its way: browser -> ingress -> Pod -> back. Resolves when the animation ends. */
  send: (request: Promise<Hello>) => Promise<void>;
};

type Props = {
  pods: PodInfo[];
  hits: Record<string, number>;
  /** Called when the response reaches the Pod, so the counter changes in sync with the animation */
  onArrive: (pod: string) => void;
};

type Kind = 'req' | 'res' | 'err';

// Flies a glowing dot between two elements of the diagram
function fly(layer: HTMLElement, from: HTMLElement, to: HTMLElement, kind: Kind, ms = 420): Promise<void> {
  const l = layer.getBoundingClientRect();
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const ax = a.left + a.width / 2 - l.left;
  const ay = a.top + a.height / 2 - l.top;
  const bx = b.left + b.width / 2 - l.left;
  const by = b.top + b.height / 2 - l.top;

  const dot = document.createElement('div');
  dot.className = `packet ${kind}`;
  layer.appendChild(dot);
  const animation = dot.animate(
    [
      { transform: `translate(${ax}px, ${ay}px) scale(0.5)`, opacity: 0 },
      { transform: `translate(${ax}px, ${ay}px) scale(1)`, opacity: 1, offset: 0.12 },
      { transform: `translate(${bx}px, ${by}px) scale(1)`, opacity: 1, offset: 0.9 },
      { transform: `translate(${bx}px, ${by}px) scale(0.6)`, opacity: 0 },
    ],
    { duration: ms, easing: 'ease-in-out', fill: 'forwards' },
  );
  return animation.finished.then(
    () => dot.remove(),
    () => dot.remove(),
  );
}

const byApp = (app: string) => (pod: PodInfo) => pod.app === app;
const byName = (a: PodInfo, b: PodInfo) => a.name.localeCompare(b.name);

function shortName(pod: PodInfo): string {
  // back-5d99578698-p227f -> p227f: the random suffix is what tells Pods apart
  return pod.name.split('-').pop() ?? pod.name;
}

function status(pod: PodInfo): { text: string; className: string } {
  if (pod.terminating) return { text: 'завершается', className: 'terminating' };
  if (!pod.ready) return { text: 'запускается', className: 'starting' };
  return { text: 'готов', className: 'ready' };
}

export const Diagram = forwardRef<DiagramHandle, Props>(function Diagram({ pods, hits, onArrive }, ref) {
  const layerRef = useRef<HTMLDivElement>(null);
  const browserRef = useRef<HTMLDivElement>(null);
  const ingressRef = useRef<HTMLDivElement>(null);
  const podEls = useRef(new Map<string, HTMLElement>());

  const nodes = useMemo(() => {
    const names = [...new Set(pods.map((p) => p.node ?? 'неизвестно'))].sort();
    return names.map((name) => ({
      name,
      pods: pods.filter((p) => (p.node ?? 'неизвестно') === name),
    }));
  }, [pods]);

  useImperativeHandle(ref, () => ({
    async send(request) {
      const layer = layerRef.current;
      const browser = browserRef.current;
      const ingress = ingressRef.current;
      if (!layer || !browser || !ingress) {
        await request.catch(() => undefined);
        return;
      }

      const toIngress = fly(layer, browser, ingress, 'req');
      let data: Hello | null = null;
      try {
        data = await request;
      } catch {
        data = null;
      }
      await toIngress;

      if (!data) {
        // the request failed: the red dot comes back from the Ingress
        await fly(layer, ingress, browser, 'err');
        return;
      }

      const pod = podEls.current.get(data.pod);
      if (pod) {
        await fly(layer, ingress, pod, 'req');
        pod.classList.remove('hit');
        void pod.offsetWidth; // restart the CSS animation when the same Pod answers twice in a row
        pod.classList.add('hit');
        setTimeout(() => pod.classList.remove('hit'), 1000);
        onArrive(data.pod);
        await fly(layer, pod, ingress, 'res');
      } else {
        onArrive(data.pod);
      }
      await fly(layer, ingress, browser, 'res');
    },
  }));

  const renderPod = (pod: PodInfo) => {
    const st = status(pod);
    const count = hits[pod.name] ?? 0;
    return (
      <div
        key={pod.name}
        ref={(el) => {
          if (el) podEls.current.set(pod.name, el);
          else podEls.current.delete(pod.name);
        }}
        className={`pod ${pod.app} ${st.className}`}
        title={pod.name}
      >
        <div className="pod-head">
          <span className="pod-icon">📦</span>
          <span className="pod-name">{shortName(pod)}</span>
          {count > 0 && <b className="pod-count">×{count}</b>}
        </div>
        <div className="pod-meta">
          <span className="tag">{pod.version}</span>
          <span className={`state ${st.className}`}>{st.text}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="diagram">
      <div className="layer" ref={layerRef} />

      <div className="lane">
        <div className="endpoint" ref={browserRef}>
          <span className="big">👤</span>
          <span>Браузер</span>
        </div>
        <span className="arrow">↓</span>
        <div className="endpoint ingress" ref={ingressRef}>
          <span className="big">🚦</span>
          <span>Ingress</span>
          <small>Traefik</small>
        </div>
      </div>
      <span className="link">→</span>

      <div className="cluster">
        <div className="cluster-title">☸️ Кластер Kubernetes</div>
        {nodes.length === 0 && <p className="muted">Pod'ов пока не видно…</p>}
        <div className="nodes">
          {nodes.map((node) => (
            <section key={node.name} className="node">
              <h3>🖥️ {node.name}</h3>
              <div className="row">
                <span className="row-label">front</span>
                <div className="pods">{node.pods.filter(byApp('front')).sort(byName).map(renderPod)}</div>
              </div>
              <div className="row">
                <span className="row-label">back</span>
                <div className="pods">{node.pods.filter(byApp('back')).sort(byName).map(renderPod)}</div>
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
});
