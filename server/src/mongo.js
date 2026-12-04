import { MongoClient, ServerApiVersion } from 'mongodb';

let client;

export function getMongoDatabase() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error('Falta MONGODB_URI en la configuración del servidor.');

  client ??= new MongoClient(uri, {
    tls: true,
    tlsAllowInvalidCertificates: false,
    tlsAllowInvalidHostnames: false,
    serverSelectionTimeoutMS: 10_000,
    serverApi: { version: ServerApiVersion.v1 },
  });
  return client.db(process.env.MONGODB_DB_NAME?.trim() || 'gamevault');
}

export async function closeMongoConnection() {
  await client?.close();
  client = undefined;
}
