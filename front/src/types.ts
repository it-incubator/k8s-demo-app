export type Hello = {
  message: string;
  pod: string;
  node: string | null;
  version: string;
  mode: string | null;
  apiKey: string | null;
  time: string;
};

export type PodInfo = {
  name: string;
  app: string; // "front" or "back"
  node: string | null;
  phase: string;
  ready: boolean;
  terminating: boolean;
  version: string;
};

export type PodsResponse = {
  inCluster: boolean;
  pods: PodInfo[];
  error?: string;
};

export type LogEntry = {
  id: number;
  time: string;
  pod?: string;
  node?: string | null;
  version?: string;
  ms: number;
  error?: string;
};
