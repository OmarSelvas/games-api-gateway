const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;
const GAMES_SERVICE_URL = process.env.GAMES_SERVICE_URL || 'http://localhost:3002';

const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(',');

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) callback(null, true);
    else callback(new Error(`CORS bloqueado: ${origin}`));
  },
  methods: ['GET', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json());

app.use((req, _res, next) => {
  console.log(`[GATEWAY] ${new Date().toISOString()} → ${req.method} ${req.path}`);
  next();
});

app.get('/health', (_req, res) => {
  res.json({ service: 'api-gateway', status: 'ok', port: PORT, gamesService: GAMES_SERVICE_URL });
});

async function forward(req, res, servicePath) {
  const url = `${GAMES_SERVICE_URL}${servicePath}`;
  console.log(`[GATEWAY] → Forward: ${url}`);
  try {
    const { data, status } = await axios.get(url, { params: req.query, timeout: 8000 });
    res.status(status).json(data);
  } catch (err) {
    const status = err.response?.status || 502;
    const message = err.response?.data?.error || err.message;
    console.error(`[GATEWAY] Error: ${message}`);
    res.status(status).json({ error: 'Error del servicio', message });
  }
}

app.get('/api/games',             (req, res) => forward(req, res, '/games'));
app.get('/api/games/suggestions', (req, res) => forward(req, res, '/games/suggestions'));
app.get('/api/games/:id/similar', (req, res) => forward(req, res, `/games/${req.params.id}/similar`));
app.get('/api/games/:id',         (req, res) => forward(req, res, `/games/${req.params.id}`));

app.use((_req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

app.listen(PORT, () => {
  console.log(`[API GATEWAY] corriendo en http://localhost:${PORT}`);
  console.log(`   → Forwarding /api/games → ${GAMES_SERVICE_URL}/games`);
});
