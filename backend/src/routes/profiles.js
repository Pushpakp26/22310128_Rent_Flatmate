import express from 'express';
import prisma from '../config/db.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { invalidateTenantScores } from '../services/compatibility.js';

const router = express.Router();

// Get tenant profile
router.get('/tenant', authenticateToken, requireRole(['TENANT']), async (req, res) => {
  try {
    const profile = await prisma.tenantProfile.findUnique({
      where: { userId: req.user.id }
    });

    if (!profile) {
      return res.status(404).json({ error: 'Tenant profile not found' });
    }

    res.json({ profile });
  } catch (error) {
    console.error('Error fetching tenant profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create or update tenant profile
router.post('/tenant', authenticateToken, requireRole(['TENANT']), async (req, res) => {
  const { preferredLocation, minBudget, maxBudget, moveInDate } = req.body;

  if (!preferredLocation || minBudget === undefined || maxBudget === undefined || !moveInDate) {
    return res.status(400).json({ error: 'All fields (preferredLocation, minBudget, maxBudget, moveInDate) are required' });
  }

  const parsedMinBudget = parseFloat(minBudget);
  const parsedMaxBudget = parseFloat(maxBudget);

  if (isNaN(parsedMinBudget) || isNaN(parsedMaxBudget) || parsedMinBudget < 0 || parsedMaxBudget < parsedMinBudget) {
    return res.status(400).json({ error: 'Invalid budget range' });
  }

  try {
    const profile = await prisma.tenantProfile.upsert({
      where: { userId: req.user.id },
      update: {
        preferredLocation,
        minBudget: parsedMinBudget,
        maxBudget: parsedMaxBudget,
        moveInDate: new Date(moveInDate)
      },
      create: {
        userId: req.user.id,
        preferredLocation,
        minBudget: parsedMinBudget,
        maxBudget: parsedMaxBudget,
        moveInDate: new Date(moveInDate)
      }
    });

    // Invalidate cached compatibility scores since the profile has changed
    await invalidateTenantScores(profile.id);
    console.log(`[Profile] Invalidate compatibility scores for tenant profile: ${profile.id}`);

    res.json({
      message: 'Profile saved successfully',
      profile
    });
  } catch (error) {
    console.error('Error saving tenant profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
