import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

// Config & Services
import { initWebSocketServer } from './services/websocket.js';

// Route Handlers
import authRouter from './routes/auth.js';
import profilesRouter from './routes/profiles.js';
import listingsRouter from './routes/listings.js';
import interestsRouter from './routes/interests.js';
import messagesRouter from './routes/messages.js';
import adminRouter from './routes/admin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 3001;

// Middlewares
app.use(cors({
  origin: '*', // Allow all origins for development/testing
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve Uploaded Photos statically
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date() });
});

// Bind API Routes
app.use('/api/auth', authRouter);
app.use('/api/profiles', profilesRouter);
app.use('/api/listings', listingsRouter);
app.use('/api/interests', interestsRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/admin', adminRouter);

// Initialize WebSocket Service linked to HTTP Server
initWebSocketServer(server);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[Error Handler]', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error'
  });
});

// Start Server
server.listen(PORT, () => {
  console.log(`===============================================`);
  console.log(`🚀 Room Renting Backend running on port ${PORT}`);
  console.log(`🔗 WS Server listening for upgrades`);
  console.log(`===============================================`);
});
