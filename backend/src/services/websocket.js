import { WebSocketServer, WebSocket } from 'ws';
import jwt from 'jsonwebtoken';
import prisma from '../config/db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-super-secret-key-13579';

// Map of userId -> ws instance
const activeSockets = new Map();

export function initWebSocketServer(server) {
  const wss = new WebSocketServer({ noServer: true });

  // Handle upgrade requests
  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url, `http://${request.headers.host}`);
    const token = url.searchParams.get('token');

    if (!token) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request, decoded);
      });
    } catch (err) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
    }
  });

  wss.on('connection', (ws, request, user) => {
    const userId = user.id;
    console.log(`[WebSocket] User connected: ${user.name} (${userId})`);
    
    // Store socket
    activeSockets.set(userId, ws);

    // Send a welcome message or system check
    ws.send(JSON.stringify({
      type: 'connection_established',
      payload: { userId }
    }));

    ws.on('message', async (messageData) => {
      try {
        const rawData = messageData.toString();
        const data = JSON.parse(rawData);

        if (data.type === 'chat_message') {
          const { listingId, receiverId, content } = data.payload;

          if (!listingId || !receiverId || !content || content.trim() === '') {
            return;
          }

          // 1. Identify which is the tenant and which is the owner
          // A thread is defined by listingId & tenantId.
          // If sender is tenant, then receiver is owner, and tenantId is user.id
          // If sender is owner, then receiver is tenant, and tenantId is receiverId
          const isTenantSender = user.role === 'TENANT';
          const tenantId = isTenantSender ? userId : receiverId;

          // 2. Validate that the interest status is ACCEPTED
          const interest = await prisma.interest.findUnique({
            where: {
              tenantId_listingId: {
                tenantId,
                listingId
              }
            },
            include: {
              listing: true
            }
          });

          if (!interest || interest.status !== 'ACCEPTED') {
            ws.send(JSON.stringify({
              type: 'error',
              payload: { message: 'Chat is not authorized. The owner must accept interest first.' }
            }));
            return;
          }

          // 3. Save message to database
          const dbMessage = await prisma.message.create({
            data: {
              listingId,
              senderId: userId,
              receiverId,
              content
            },
            include: {
              sender: {
                select: { id: true, name: true, role: true }
              }
            }
          });

          // 4. Dispatch message to recipient if online
          const receiverSocket = activeSockets.get(receiverId);
          if (receiverSocket && receiverSocket.readyState === WebSocket.OPEN) {
            receiverSocket.send(JSON.stringify({
              type: 'chat_message',
              payload: dbMessage
            }));
          }

          // 5. Acknowledge message sent to sender
          ws.send(JSON.stringify({
            type: 'message_sent_ack',
            payload: dbMessage
          }));
        }
      } catch (err) {
        console.error('[WebSocket] Error processing message:', err);
        ws.send(JSON.stringify({
          type: 'error',
          payload: { message: 'Failed to process message' }
        }));
      }
    });

    ws.on('close', () => {
      console.log(`[WebSocket] User disconnected: ${user.name} (${userId})`);
      activeSockets.delete(userId);
    });

    ws.on('error', (err) => {
      console.error(`[WebSocket] Error for user ${user.name}:`, err);
      activeSockets.delete(userId);
    });
  });

  return wss;
}
