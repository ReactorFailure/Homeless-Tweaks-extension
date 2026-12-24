export type PageKind = 'home' | 'game' | 'other';

export function detectPage(pathname = location.pathname): PageKind {
  // optional locale prefix like /en or /pt-br
  const p = pathname.replace(/^\/[a-z]{2}(-[a-z]{2})?(?=\/)/i, '');
  if (p === '/home' || p.startsWith('/home/')) return 'home';
  if (/^\/games\/\d+/.test(p)) return 'game';
  return 'other';
}

export function placeIdFromUrl(url: string): string | null {
  return /\/games\/(\d+)/.exec(url)?.[1] ?? null;
}