import { Injectable } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { request } from 'node:https';

const SERVICE_ACCOUNT = '/var/run/secrets/kubernetes.io/serviceaccount';

export interface PodInfo {
  name: string;
  app: string; // value of the "app" label: front or back
  node: string | null;
  phase: string;
  ready: boolean;
  terminating: boolean;
  version: string; // image tag
}

export interface PodsResponse {
  inCluster: boolean;
  pods: PodInfo[];
  error?: string;
}

interface KubePod {
  metadata: { name: string; labels?: Record<string, string>; deletionTimestamp?: string };
  spec: { nodeName?: string; containers: { image: string }[] };
  status: { phase?: string; conditions?: { type: string; status: string }[] };
}

function tagOf(image: string): string {
  const name = image.slice(image.lastIndexOf('/') + 1);
  const colon = name.lastIndexOf(':');
  return colon === -1 ? 'latest' : name.slice(colon + 1);
}

// Reads the list of Pods from the Kubernetes API with the Pod's own ServiceAccount token.
// This is what lets the frontend draw the cluster. Outside Kubernetes there is no token,
// so the endpoint answers inCluster=false and the page falls back to the Pods it has seen.
@Injectable()
export class PodsService {
  private cache?: { at: number; value: PodsResponse };

  async list(): Promise<PodsResponse> {
    // Many browsers can poll at once; one API call per 700 ms is enough for all of them
    if (this.cache && Date.now() - this.cache.at < 700) return this.cache.value;

    let value: PodsResponse;
    try {
      value = { inCluster: true, pods: await this.fetchPods() };
    } catch (e) {
      const notInCluster = (e as NodeJS.ErrnoException).code === 'ENOENT';
      value = {
        inCluster: !notInCluster,
        pods: [],
        error: notInCluster ? undefined : e instanceof Error ? e.message : String(e),
      };
    }
    this.cache = { at: Date.now(), value };
    return value;
  }

  private async fetchPods(): Promise<PodInfo[]> {
    const [token, ca, namespace] = await Promise.all([
      readFile(`${SERVICE_ACCOUNT}/token`, 'utf8'),
      readFile(`${SERVICE_ACCOUNT}/ca.crt`),
      readFile(`${SERVICE_ACCOUNT}/namespace`, 'utf8'),
    ]);
    const path = `/api/v1/namespaces/${namespace.trim()}/pods?labelSelector=${encodeURIComponent('app in (front,back)')}`;

    const body = await new Promise<string>((resolve, reject) => {
      const req = request(
        {
          host: process.env.KUBERNETES_SERVICE_HOST,
          port: process.env.KUBERNETES_SERVICE_PORT ?? 443,
          path,
          ca,
          headers: { Authorization: `Bearer ${token.trim()}`, Accept: 'application/json' },
          timeout: 3000,
        },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () =>
            res.statusCode === 200 ? resolve(data) : reject(new Error(`Kubernetes API: HTTP ${res.statusCode}`)),
          );
        },
      );
      req.on('timeout', () => req.destroy(new Error('Kubernetes API timeout')));
      req.on('error', reject);
      req.end();
    });

    return (JSON.parse(body).items as KubePod[]).map((pod) => ({
      name: pod.metadata.name,
      app: pod.metadata.labels?.app ?? 'unknown',
      node: pod.spec.nodeName ?? null,
      phase: pod.status.phase ?? 'Unknown',
      ready: pod.status.conditions?.some((c) => c.type === 'Ready' && c.status === 'True') ?? false,
      terminating: Boolean(pod.metadata.deletionTimestamp),
      version: tagOf(pod.spec.containers[0]?.image ?? ''),
    }));
  }
}
