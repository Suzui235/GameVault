import { MongoServerError } from 'mongodb';
import { closeMongoConnection, getMongoDatabase } from './mongo.js';

const gameId = { bsonType: 'string', pattern: '^[1-9][0-9]{0,15}$' };
const requiredText = { bsonType: 'string', minLength: 1 };
const date = { bsonType: 'date' };

const collections = [
  {
    name: 'reviews',
    required: ['gameId', 'rating', 'comment', 'createdAt', 'updatedAt'],
    properties: {
      gameId,
      rating: { bsonType: ['int', 'long'], minimum: 1, maximum: 5 },
      comment: requiredText,
      createdAt: date,
      updatedAt: date,
    },
  },
  {
    name: 'activity_history',
    required: ['action', 'description', 'createdAt'],
    properties: {
      gameId,
      action: requiredText,
      description: requiredText,
      createdAt: date,
      metadata: { bsonType: 'object' },
    },
  },
];

async function setupMongo() {
  const db = getMongoDatabase();
  await db.command({ ping: 1 });

  for (const { name, required, properties } of collections) {
    try {
      await db.createCollection(name, { validator: { $jsonSchema: { bsonType: 'object', required, properties } } });
    } catch (error) {
      if (!(error instanceof MongoServerError) || error.code !== 48) throw error;
      console.log(`${name} ya existe. Se conservó su configuración.`);
    }
    const collection = db.collection(name);
    await collection.createIndex({ gameId: 1, createdAt: -1 });
    await collection.createIndex({ createdAt: -1 });
    console.log(`${name}: colección disponible e índices verificados.`);
  }
}

try {
  await setupMongo();
} catch (error) {
  if (!process.env.MONGODB_URI?.trim()) {
    console.error('Configura MONGODB_URI en server/.env y vuelve a ejecutar el comando.');
  } else {
    const code = typeof error.code === 'number' ? ` (código ${error.code})` : '';
    console.error(`No se pudo preparar MongoDB Atlas${code}. Revisa el URI, el usuario y la lista de acceso de red.`);
  }
  process.exitCode = 1;
} finally {
  await closeMongoConnection();
}
