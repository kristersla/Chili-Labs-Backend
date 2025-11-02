import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import http from 'http';
import path from 'path';
import routes from './routes.js';
import { jsend } from './jsend.js';
import { attachSocket } from './socket.js';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
app.use('/api', routes);
app.get('/health', (_req, res) => res.json(jsend.success({ ok: true })));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json(jsend.error('Unexpected server error'));
});

const server = http.createServer(app);
const socketApi = attachSocket(server);
app.set('socketApi', socketApi);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`API on http://localhost:${PORT}`);
});
