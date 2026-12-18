import { expect, it } from 'vitest';
import { resolveE2eOrigin } from '../e2e/support/origin';
it('pins browser testing to loopback while allowing a separate disposable server', () => {
  expect(resolveE2eOrigin('3002')).toBe('http://127.0.0.1:3002');
  for (const port of ['443', '65536', '3000/path', 'https://example.test', '03000', '3000@host'])
    expect(() => resolveE2eOrigin(port)).toThrow();
});
