export interface BannerModalPayload {
  imagem?: string;
  texto?: string;
  botaoTexto?: string;
  botaoUrl?: string;
  botaoDestino?: string;
}

export const parseBannerModalValue = (value: string): Required<BannerModalPayload> => {
  let parsed: BannerModalPayload = { texto: value };
  try {
    const candidate: unknown = JSON.parse(value);
    if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
      parsed = candidate as BannerModalPayload;
    }
  } catch {
    // Preserve legacy plain-text banners.
  }
  const text = (value: unknown) => typeof value === 'string' ? value : '';
  return {
    imagem: text(parsed.imagem),
    texto: text(parsed.texto),
    botaoTexto: text(parsed.botaoTexto),
    botaoUrl: text(parsed.botaoUrl),
    botaoDestino: parsed.botaoDestino === 'same_page' ? 'same_page' : 'new_page',
  };
};

export const safeBannerUrl = (raw: string): string | null => {
  const value = raw.trim();
  if (!value || /[\s\\\u0000-\u001f]/.test(value)) return null;
  if (value.startsWith('//')) return null;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  if (!/^https?:\/\//i.test(value) && /^[a-z][a-z\d+.-]*:/i.test(value)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname.includes('.') || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
};

export const splitBannerLinks = (text: string): { text: string; href?: string }[] => {
  const parts: { text: string; href?: string }[] = [];
  const pattern = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi;
  let offset = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    let link = match[0].replace(/[.,;:!?]+$/, '');
    while (link.endsWith(')') && (link.match(/\)/g)?.length ?? 0) > (link.match(/\(/g)?.length ?? 0)) link = link.slice(0, -1);
    if (index > offset) parts.push({ text: text.slice(offset, index) });
    const href = safeBannerUrl(link);
    parts.push(href ? { text: link, href } : { text: link });
    offset = index + link.length;
  }
  if (offset < text.length) parts.push({ text: text.slice(offset) });
  return parts;
};