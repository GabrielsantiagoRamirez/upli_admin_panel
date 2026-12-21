// Keep the inherited screens in source while restricting their published routes.
const retiredSegments = new Set([
  'master', 'movie', 'movie-scanner', 'move', 'kids', 'kids-payments',
  'family-payments', 'family-chat', 'vakupli', 'nfc-charge',
  'mercadopago-funds', 'loyalty', 'bonuses', 'membership', 'memberships',
  'secure-shipments', 'non-financial', 'trans-conecta-pay', 'master-login',
]);

export function isTransConectaPath(path: string): boolean {
  return !path.split('/').some(segment => retiredSegments.has(segment));
}
