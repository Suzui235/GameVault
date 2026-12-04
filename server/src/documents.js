import { Router } from 'express';
import { MongoError, ObjectId } from 'mongodb';
import { ApiError, findGame, parseId, requiredText } from './library.js';
import { getMongoDatabase } from './mongo.js';

const collections = { reviews: 'reviews', history: 'activity_history' };

function getCollection(resource) {
  if (!process.env.MONGODB_URI?.trim()) throw new ApiError(503, 'MongoDB Atlas aún no está configurado.');
  return getMongoDatabase().collection(collections[resource]);
}

function parseDocumentId(value) {
  if (!ObjectId.isValid(value)) throw new ApiError(400, 'El identificador del documento no es válido.');
  return new ObjectId(value);
}

async function readInput(resource, body, existing) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'Envía un objeto JSON.');
  }

  const isReview = resource === 'reviews';
  const hasGame = body.gameId !== undefined && body.gameId !== null && body.gameId !== '';
  const gameId = isReview || hasGame ? String(parseId(body.gameId)) : undefined;
  let fields;

  if (isReview) {
    if (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) {
      throw new ApiError(400, 'La calificación debe ser un entero entre 1 y 5.');
    }
    fields = { gameId, rating: body.rating, comment: requiredText(body.comment, 'reseña'), updatedAt: new Date() };
  } else {
    fields = { action: requiredText(body.action, 'actividad'), description: requiredText(body.description, 'descripción') };
    if (gameId) fields.gameId = gameId;
    if (body.metadata !== undefined && body.metadata !== null) {
      if (typeof body.metadata !== 'object' || Array.isArray(body.metadata)) {
        throw new ApiError(400, 'Los metadatos deben ser un objeto JSON.');
      }
      fields.metadata = body.metadata;
    }
  }
  // Una referencia histórica existente puede conservarse después de eliminar su juego.
  if (gameId && (isReview || gameId !== existing?.gameId)) await findGame(gameId);
  return fields;
}

function filterByGame(value) {
  return value === undefined ? {} : { gameId: String(parseId(value)) };
}

function requireDocument(document) {
  if (!document) throw new ApiError(404, 'Documento no encontrado.');
  return document;
}

export const documents = Router();

for (const resource of Object.keys(collections)) {
  const path = `/${resource}`;
  const record = `${path}/:id`;

  documents.get(path, async (request, response) => {
    const rows = await getCollection(resource).find(filterByGame(request.query.gameId)).sort({ createdAt: -1 }).toArray();
    response.json(rows);
  });
  documents.post(path, async (request, response) => {
    const fields = await readInput(resource, request.body);
    const document = { ...fields, createdAt: new Date() };
    const { insertedId } = await getCollection(resource).insertOne(document);
    response.location(`/api${path}/${insertedId}`).status(201).json({ ...document, _id: insertedId });
  });
  documents.get(record, async (request, response) => {
    const filter = { _id: parseDocumentId(request.params.id) };
    response.json(requireDocument(await getCollection(resource).findOne(filter)));
  });
  documents.put(record, async (request, response) => {
    const filter = { _id: parseDocumentId(request.params.id) };
    const collection = getCollection(resource);
    const existing = requireDocument(await collection.findOne(filter));
    const fields = await readInput(resource, request.body, existing);
    const replacement = { ...fields, createdAt: existing.createdAt };
    response.json(requireDocument(await collection.findOneAndReplace(filter, replacement, { returnDocument: 'after' })));
  });
  documents.delete(record, async (request, response) => {
    const filter = { _id: parseDocumentId(request.params.id) };
    const result = await getCollection(resource).deleteOne(filter);
    if (!result.deletedCount) throw new ApiError(404, 'Documento no encontrado.');
    response.status(204).end();
  });
}

documents.get('/games/:id/details', async (request, response) => {
  const game = await findGame(request.params.id);
  const filter = { gameId: String(game.id) };
  const [reviews, history] = await Promise.all([
    getCollection('reviews').find(filter).sort({ createdAt: -1 }).toArray(),
    getCollection('history').find(filter).sort({ createdAt: -1 }).toArray(),
  ]);
  response.json({ game, reviews, history });
});

documents.use((error, _request, _response, next) => {
  if (error instanceof MongoError) return next(new ApiError(502, 'MongoDB Atlas no pudo completar la operación.'));
  return next(error);
});
