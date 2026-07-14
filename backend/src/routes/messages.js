import express from 'express';
import prisma from '../config/db.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// GET message history for a specific room thread between a tenant and owner
router.get('/:listingId/:tenantId', authenticateToken, async (req, res) => {
  const { listingId, tenantId } = req.params;
  const currentUserId = req.user.id;
  const role = req.user.role;

  try {
    // 1. Verify that the interest request for this tenant and listing is ACCEPTED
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

    if (!interest) {
      return res.status(404).json({ error: 'Interest request not found' });
    }

    if (interest.status !== 'ACCEPTED') {
      return res.status(403).json({ error: 'Chat is locked until the owner accepts your interest request.' });
    }

    // 2. Authorization guard: Only the tenant, the room owner, or an admin can access this history
    const isTenant = currentUserId === tenantId;
    const isOwner = currentUserId === interest.listing.ownerId;
    const isAdmin = role === 'ADMIN';

    if (!isTenant && !isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Forbidden: You are not a participant in this chat thread.' });
    }

    // 3. Retrieve messages
    const messages = await prisma.message.findMany({
      where: {
        listingId,
        OR: [
          { senderId: tenantId, receiverId: interest.listing.ownerId },
          { senderId: interest.listing.ownerId, receiverId: tenantId }
        ]
      },
      include: {
        sender: {
          select: { id: true, name: true, role: true }
        }
      },
      orderBy: { createdAt: 'asc' }
    });

    res.json({ messages });
  } catch (error) {
    console.error('Error fetching message history:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
