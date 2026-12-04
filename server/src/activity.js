import { getMongoDatabase } from './mongo.js';

export const activityWarningHeader = 'X-GameVault-Activity-Warning';

export async function recordGameActivity(response, action, game, previousStatus) {
  const descriptions = {
    GAME_CREATED: `Se agregó «${game.title}» a la biblioteca.`,
    GAME_UPDATED: `Se editó «${game.title}».`,
    GAME_DELETED: `Se eliminó «${game.title}» de la biblioteca.`,
    STATUS_CHANGED: `«${game.title}» cambió de ${previousStatus} a ${game.status}.`,
  };

  const metadata = { title: game.title, status: game.status };
  if (action === 'STATUS_CHANGED') metadata.previousStatus = previousStatus;

  try {
    await getMongoDatabase().collection('activity_history').insertOne({
      gameId: String(game.id),
      action,
      description: descriptions[action],
      createdAt: new Date(),
      metadata,
    }, { timeoutMS: 4000 });
  } catch {
    response.set(activityWarningHeader, 'unconfirmed');
    console.error(`No se confirmó la actividad ${action} del juego ${game.id}.`);
  }
}
