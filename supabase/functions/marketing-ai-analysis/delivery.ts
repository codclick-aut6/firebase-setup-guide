export function publicWebhookUrl(value: string): URL {
  const url = new URL(value);
  const host = url.hostname.toLowerCase();
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443') ||
      !host.includes('.') || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.localhost') ||
      host.includes(':') || /^\d+(\.\d+){3}$/.test(host)) {
    throw new Error('Use um webhook HTTPS público, sem credenciais na URL.');
  }
  return url;
}

export function publicIpv4(address: string): boolean {
  const parts = address.split('.').map(Number);
  if (parts.length !== 4 || parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = parts;
  return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || b === 0)) || (a === 100 && b >= 64 && b <= 127) ||
    (a === 198 && (b === 18 || b === 19)));
}

export async function deliverAnalysis(url: URL, payload: unknown, send: typeof fetch = fetch) {
  const response = await send(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload), redirect: 'error', signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error('O n8n recusou o envio. Confira o webhook e o fluxo ativo.');
  // Do not expose or log n8n responses or communication credentials.
  await response.body?.cancel();
}
