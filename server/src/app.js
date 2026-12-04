import cors from 'cors';
import express from 'express';
import { handleApiError, library } from './library.js';
import { documents } from './documents.js';
import { activityWarningHeader } from './activity.js';
import { requireLibraryAccess } from './access.js';

const app = express();
const port = Number(process.env.PORT || 3000);
const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

app.disable('x-powered-by');
app.use(cors({ origin: clientUrl, exposedHeaders: [activityWarningHeader] }));
app.use(express.json());

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' });
});

app.use('/api', requireLibraryAccess);
app.use('/api', library);
app.use('/api', documents);
app.use(handleApiError);

const server = app.listen(port);

server.on('listening', () => {
  console.log(`GameVault API escuchando en el puerto ${port}`);
});

server.on('error', (error) => {
  console.error(`GameVault API no pudo iniciar en el puerto ${port}: ${error.code || error.message}`);
  process.exitCode = 1;
});
