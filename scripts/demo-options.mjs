export function ngrokOrigin(value) {
  try {
    const url = new URL(value);
    if (
      url.protocol !== 'https:' ||
      url.origin !== value ||
      !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.ngrok-free\.(?:app|dev)$/.test(url.hostname)
    )
      throw Error();
    return url.origin;
  } catch {
    throw Error('NGROK_ORIGIN_REJECTED');
  }
}
export function ngrokArguments(origin) {
  return [
    'http',
    'http://127.0.0.1:3102',
    '--url',
    ngrokOrigin(origin),
    '--inspect=false',
    '--log=false',
  ];
}
export function tunnelEnvironment(env) {
  return Object.fromEntries(
    ['SystemRoot', 'WINDIR', 'TEMP', 'TMP', 'PATH', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA']
      .filter((k) => env[k])
      .map((k) => [k, env[k]]),
  );
}
