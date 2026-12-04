import { createHash, timingSafeEqual } from 'node:crypto';

const accessKey = process.env.GAMEVAULT_ACCESS_KEY;
const hash = (value) => createHash('sha256').update(value).digest();
const expected = accessKey ? hash(accessKey) : null;

if ((accessKey || process.env.NODE_ENV === 'production') && !/^[!-~]{32,256}$/.test(accessKey ?? '')) {
  throw new Error('Configura GAMEVAULT_ACCESS_KEY con 32 a 256 caracteres ASCII sin espacios.');
}

export function requireLibraryAccess(request, response, next) {
  response.set('Cache-Control', 'private, no-store');
  if (!expected) return next();
  const authorization = request.get('Authorization') ?? '';
  const match = /^Bearer ([^\s]+)$/i.exec(authorization);
  if (match && timingSafeEqual(expected, hash(match[1]))) return next();
  response.set('WWW-Authenticate', 'Bearer realm="GameVault"');
  return response.status(401).json({ error: 'Escribe una clave de acceso válida para abrir la biblioteca.' });
}
