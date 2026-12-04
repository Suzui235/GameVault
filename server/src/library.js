import { Router } from 'express';
import { recordGameActivity } from './activity.js';

const statuses = new Set(['Pendiente', 'Jugando', 'Terminado']);
const resources = {
  platforms: { select: 'id,name,created_at', order: 'name.asc,id.asc' },
  games: { select: '*,platform:platforms(id,name)', order: 'created_at.desc,id.desc' },
};

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function parseId(value) {
  if (!['string', 'number'].includes(typeof value) || !/^[1-9]\d{0,15}$/.test(String(value)) || !Number.isSafeInteger(Number(value))) {
    throw new ApiError(400, 'El identificador debe ser un entero positivo válido.');
  }
  return Number(value);
}

export function requiredText(value, field) {
  if (typeof value !== 'string' || !value.trim() || value.includes('\0')) {
    throw new ApiError(400, `El campo ${field} es obligatorio y debe contener texto válido.`);
  }
  return value.trim();
}

function parseRecord(resource, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'Envía un objeto JSON.');
  }
  if (resource === 'platforms') return { name: requiredText(body.name, 'nombre') };

  const { status, release_year: year = null, notes = null } = body;
  if (!statuses.has(status)) throw new ApiError(400, 'Selecciona Pendiente, Jugando o Terminado.');
  if (year !== null && (!Number.isInteger(year) || year < 1 || year > 9999)) {
    throw new ApiError(400, 'El año debe ser un entero entre 1 y 9999.');
  }
  if (notes !== null && (typeof notes !== 'string' || notes.includes('\0'))) {
    throw new ApiError(400, 'Las notas deben ser texto válido.');
  }

  return {
    title: requiredText(body.title, 'título'),
    genre: requiredText(body.genre, 'género'),
    platform_id: parseId(body.platform_id),
    status,
    release_year: year,
    notes: notes?.trim() || null,
  };
}

async function query(resource, { method = 'GET', id, body, previousUpdate } = {}) {
  const projectUrl = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const legacyKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!projectUrl || !(secret || legacyKey)) throw new ApiError(503, 'Supabase aún no está configurado en el servidor.');

  const url = new URL(`/rest/v1/${resource}`, projectUrl);
  if (url.protocol !== 'https:') throw new ApiError(503, 'La URL de Supabase debe usar HTTPS.');
  url.searchParams.set('select', resources[resource].select);
  if (id) url.searchParams.set('id', `eq.${id}`);
  if (previousUpdate) url.searchParams.set('updated_at', `eq.${previousUpdate}`);
  if (method === 'GET' && !id) url.searchParams.set('order', resources[resource].order);

  const headers = { apikey: secret || legacyKey };
  if (!secret) headers.Authorization = `Bearer ${legacyKey}`;
  if (method !== 'GET') headers.Prefer = 'return=representation';
  if (body) headers['Content-Type'] = 'application/json';

  let response;
  let data;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body && JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    data = await response.json();
  } catch {
    throw new ApiError(502, 'No se pudo obtener respuesta de Supabase.');
  }
  if (response.ok && Array.isArray(data)) return data;
  if (data?.code === '23505') throw new ApiError(409, 'Ya existe una plataforma con ese nombre.');
  if (['23001', '23503'].includes(data?.code)) {
    throw new ApiError(409, resource === 'platforms' ? 'La plataforma tiene juegos asociados.' : 'La plataforma seleccionada no existe.');
  }
  if (data?.code === '23514') throw new ApiError(400, 'El registro no cumple las reglas de validación.');
  throw new ApiError(502, 'Supabase rechazó la operación. Revisa la configuración del servidor.');
}

export const library = Router();

function findRecord(rows) {
  if (!rows.length) throw new ApiError(404, 'Registro no encontrado.');
  return rows[0];
}

export async function findGame(id) {
  return findRecord(await query('games', { id: parseId(id) }));
}

for (const resource of Object.keys(resources)) {
  const collection = `/${resource}`;
  const record = `${collection}/:id`;

  library.get(collection, async (_request, response) => {
    response.json(await query(resource));
  });
  library.post(collection, async (request, response) => {
    const body = parseRecord(resource, request.body);
    const [created] = await query(resource, { method: 'POST', body });
    if (resource === 'games') await recordGameActivity(response, 'GAME_CREATED', created);
    response.location(`/api/${resource}/${created.id}`).status(201).json(created);
  });
  library.get(record, async (request, response) => {
    response.json(findRecord(await query(resource, { id: parseId(request.params.id) })));
  });
  library.put(record, async (request, response) => {
    const id = parseId(request.params.id);
    const body = parseRecord(resource, request.body);
    const previous = resource === 'games' ? await findGame(id) : null;
    const rows = await query(resource, { method: 'PATCH', id, body, previousUpdate: previous?.updated_at });
    if (previous && !rows.length) throw new ApiError(409, 'El juego cambió durante la edición. Recarga el detalle e inténtalo de nuevo.');
    const updated = findRecord(rows);
    if (previous) {
      const action = previous.status === updated.status ? 'GAME_UPDATED' : 'STATUS_CHANGED';
      await recordGameActivity(response, action, updated, previous.status);
    }
    response.json(updated);
  });
  library.delete(record, async (request, response) => {
    const deleted = findRecord(await query(resource, { method: 'DELETE', id: parseId(request.params.id) }));
    if (resource === 'games') await recordGameActivity(response, 'GAME_DELETED', deleted);
    response.status(204).end();
  });
}

export function handleApiError(error, _request, response, _next) {
  if (error instanceof ApiError) return response.status(error.status).json({ error: error.message });
  if (error.type === 'entity.parse.failed') return response.status(400).json({ error: 'El JSON enviado no es válido.' });
  if (error.type === 'entity.too.large') return response.status(413).json({ error: 'El cuerpo de la petición es demasiado grande.' });
  return response.status(500).json({ error: 'Ocurrió un error interno.' });
}
