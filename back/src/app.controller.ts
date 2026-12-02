import { Controller, Get } from '@nestjs/common';
import { hostname } from 'node:os';

// Secret values must never be shown in full, even in a demo
function mask(value?: string): string | null {
  if (!value) return null;
  if (value.length <= 4) return '••••';
  return value.slice(0, 2) + '•'.repeat(value.length - 4) + value.slice(-2);
}

@Controller()
export class AppController {
  @Get('hello')
  hello() {
    return {
      message: 'Hello from Kubernetes!',
      pod: hostname(), // inside Kubernetes the hostname is the Pod name
      node: process.env.NODE_NAME ?? null, // set via downward API in the Deployment
      version: process.env.APP_VERSION ?? 'dev',
      mode: process.env.APP_MODE ?? null, // comes from a ConfigMap
      apiKey: mask(process.env.API_KEY), // comes from a Secret
      time: new Date().toISOString(),
    };
  }

  @Get('health')
  health() {
    return { status: 'ok' };
  }
}
