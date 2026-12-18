import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { initializeAiBudget } from '../src/lib/ai-durable-budget.ts';
mkdirSync(resolve('.local'), { recursive: true });
try {
  initializeAiBudget(resolve('.local/ai-budget.sqlite'));
  console.log('Local AI budget initialized: internal ceiling USD 4, no API request made.');
} catch {
  console.error('Budget already exists or setup failed. It was not reset.');
  process.exitCode = 1;
}
