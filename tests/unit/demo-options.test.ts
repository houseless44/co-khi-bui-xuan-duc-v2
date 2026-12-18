import { expect, it } from 'vitest';
const { ngrokOrigin, ngrokArguments, tunnelEnvironment } = await import(
  new URL('../../scripts/demo-options.mjs', import.meta.url).href
);
it('starts only the pinned HTTPS endpoint with request inspection and logging disabled', () => {
  expect(ngrokArguments('https://fixture.ngrok-free.dev')).toEqual([
    'http',
    'http://127.0.0.1:3102',
    '--url',
    'https://fixture.ngrok-free.dev',
    '--inspect=false',
    '--log=false',
  ]);
  for (const invalid of [
    'https://*.ngrok-free.dev',
    'https://fixture.ngrok-free.dev/',
    'http://fixture.ngrok-free.dev',
    'https://fixture.ngrok-free.dev:443',
    'https://fixture.ngrok-free.dev.evil.test',
  ])
    expect(() => ngrokOrigin(invalid)).toThrow();
});
it('never passes application, database, OpenAI or ngrok secrets to tunnel child environment', () => {
  expect(
    tunnelEnvironment({
      SystemRoot: 'C:/Windows',
      PATH: 'bin',
      OPENAI_API_KEY: 'fixture',
      V2_PUBLIC_DATABASE_URL: 'fixture',
      NGROK_AUTHTOKEN: 'fixture',
      B2_ADMIN_PASSWORD: 'fixture',
    }),
  ).toEqual({ SystemRoot: 'C:/Windows', PATH: 'bin' });
});
