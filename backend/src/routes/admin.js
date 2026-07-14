import express from 'express';
import prisma from '../config/db.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

// Apply auth and admin checks to all routes in this router
router.use(authenticateToken, requireRole(['ADMIN']));

// GET overall platform activity & statistics
router.get('/stats', async (req, res) => {
  try {
    const totalUsers = await prisma.user.count();
    const tenantCount = await prisma.user.count({ where: { role: 'TENANT' } });
    const ownerCount = await prisma.user.count({ where: { role: 'OWNER' } });
    const adminCount = await prisma.user.count({ where: { role: 'ADMIN' } });
    
    const totalListings = await prisma.roomListing.count();
    const filledListings = await prisma.roomListing.count({ where: { isFilled: true } });
    const activeListings = totalListings - filledListings;

    const totalInterests = await prisma.interest.count();
    const acceptedInterests = await prisma.interest.count({ where: { status: 'ACCEPTED' } });
    const pendingInterests = await prisma.interest.count({ where: { status: 'PENDING' } });
    const declinedInterests = await prisma.interest.count({ where: { status: 'DECLINED' } });

    const totalMessages = await prisma.message.count();

    res.json({
      stats: {
        users: {
          total: totalUsers,
          tenants: tenantCount,
          owners: ownerCount,
          admins: adminCount
        },
        listings: {
          total: totalListings,
          active: activeListings,
          filled: filledListings
        },
        interests: {
          total: totalInterests,
          accepted: acceptedInterests,
          pending: pendingInterests,
          declined: declinedInterests
        },
        messages: {
          total: totalMessages
        }
      }
    });
  } catch (error) {
    console.error('Error fetching admin stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET all users
router.get('/users', async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        tenantProfile: true
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ users });
  } catch (error) {
    console.error('Error fetching admin users:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE user
router.delete('/users/:id', async (req, res) => {
  try {
    const userId = req.params.id;

    // Prevent self-deletion
    if (userId === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own admin account.' });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    await prisma.user.delete({
      where: { id: userId }
    });

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET all listings (for admin management)
router.get('/listings', async (req, res) => {
  try {
    const listings = await prisma.roomListing.findMany({
      include: {
        owner: {
          select: { id: true, name: true, email: true }
        },
        interests: true
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ listings });
  } catch (error) {
    console.error('Error fetching admin listings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
