import express from 'express';
import prisma from '../config/db.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { notifyOwnerOfNewInterest, notifyTenantOfInterestUpdate } from '../services/notification.js';

const router = express.Router();

// Express interest in a room (TENANT only)
router.post('/:listingId', authenticateToken, requireRole(['TENANT']), async (req, res) => {
  const { listingId } = req.params;

  try {
    const listing = await prisma.roomListing.findUnique({
      where: { id: listingId },
      include: { owner: true }
    });

    if (!listing) {
      return res.status(404).json({ error: 'Room listing not found' });
    }

    if (listing.isFilled) {
      return res.status(400).json({ error: 'This room has already been filled' });
    }

    // Check if tenant profile exists
    const tenantProfile = await prisma.tenantProfile.findUnique({
      where: { userId: req.user.id }
    });

    if (!tenantProfile) {
      return res.status(400).json({ error: 'Please create your profile first before expressing interest.' });
    }

    // Check if interest already exists
    const existingInterest = await prisma.interest.findUnique({
      where: {
        tenantId_listingId: {
          tenantId: req.user.id,
          listingId
        }
      }
    });

    if (existingInterest) {
      return res.status(400).json({ error: 'You have already expressed interest in this room.' });
    }

    // Create interest
    const interest = await prisma.interest.create({
      data: {
        tenantId: req.user.id,
        listingId,
        status: 'PENDING'
      }
    });

    // Trigger email notification in background (checks compatibility score >= 80 inside the notification service)
    notifyOwnerOfNewInterest(interest.id).catch(err => {
      console.error('[Interest] Background notification to owner failed:', err);
    });

    res.status(210).json({
      message: 'Interest expressed successfully',
      interest
    });
  } catch (error) {
    console.error('Error expressing interest:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET user interests
router.get('/', authenticateToken, async (req, res) => {
  try {
    if (req.user.role === 'TENANT') {
      // Tenants see interests they have sent
      const interests = await prisma.interest.findMany({
        where: { tenantId: req.user.id },
        include: {
          listing: {
            include: {
              owner: {
                select: { id: true, name: true, email: true }
              }
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      });

      // Attach compatibility scores
      const tenantProfile = await prisma.tenantProfile.findUnique({
        where: { userId: req.user.id }
      });

      const formatted = await Promise.all(
        interests.map(async (interest) => {
          let score = null;
          if (tenantProfile) {
            const comp = await prisma.compatibilityScore.findUnique({
              where: {
                tenantProfileId_listingId: {
                  tenantProfileId: tenantProfile.id,
                  listingId: interest.listingId
                }
              }
            });
            score = comp ? comp.score : null;
          }
          return {
            ...interest,
            compatibilityScore: score
          };
        })
      );

      return res.json({ interests: formatted });
    } else if (req.user.role === 'OWNER') {
      // Owners see interests received on their room listings
      const interests = await prisma.interest.findMany({
        where: {
          listing: {
            ownerId: req.user.id
          }
        },
        include: {
          tenant: {
            select: {
              id: true,
              name: true,
              email: true,
              tenantProfile: true
            }
          },
          listing: true
        },
        orderBy: { createdAt: 'desc' }
      });

      // Format with compatibility score
      const formatted = await Promise.all(
        interests.map(async (interest) => {
          let score = null;
          let explanation = '';
          const profile = interest.tenant.tenantProfile;
          if (profile) {
            const comp = await prisma.compatibilityScore.findUnique({
              where: {
                tenantProfileId_listingId: {
                  tenantProfileId: profile.id,
                  listingId: interest.listingId
                }
              }
            });
            score = comp ? comp.score : null;
            explanation = comp ? comp.explanation : '';
          }
          return {
            ...interest,
            compatibility: { score, explanation }
          };
        })
      );

      return res.json({ interests: formatted });
    }

    // Admins see everything
    const interests = await prisma.interest.findMany({
      include: {
        tenant: true,
        listing: {
          include: { owner: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ interests });
  } catch (error) {
    console.error('Error fetching interests:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update interest request status (OWNER only)
router.patch('/:interestId', authenticateToken, requireRole(['OWNER']), async (req, res) => {
  const { interestId } = req.params;
  const { status } = req.body; // "ACCEPTED" or "DECLINED"

  if (!status || !['ACCEPTED', 'DECLINED'].includes(status.toUpperCase())) {
    return res.status(400).json({ error: 'Invalid status. Must be ACCEPTED or DECLINED' });
  }

  try {
    const interest = await prisma.interest.findUnique({
      where: { id: interestId },
      include: {
        listing: true
      }
    });

    if (!interest) {
      return res.status(404).json({ error: 'Interest request not found' });
    }

    // Verify owner ownership
    if (interest.listing.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden: You do not own the listing associated with this interest request' });
    }

    const updatedInterest = await prisma.interest.update({
      where: { id: interestId },
      data: { status: status.toUpperCase() }
    });

    // Trigger email notification in background
    notifyTenantOfInterestUpdate(updatedInterest.id).catch(err => {
      console.error('[Interest] Background notification to tenant failed:', err);
    });

    res.json({
      message: `Interest request was ${updatedInterest.status.toLowerCase()}`,
      interest: updatedInterest
    });
  } catch (error) {
    console.error('Error updating interest status:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
