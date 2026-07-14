import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import prisma from '../config/db.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { getOrComputeCompatibility, invalidateListingScores } from '../services/compatibility.js';

const router = express.Router();

// Ensure uploads directory exists
const uploadsDir = './uploads';
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Multer Config for local file upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, `room-${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|webp/;
    const mimetype = filetypes.test(file.mimetype);
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error('Only images (jpg, jpeg, png, webp) are allowed'));
  }
});

// GET all listings (filtered & ranked by compatibility for tenants)
router.get('/', authenticateToken, async (req, res) => {
  const { location, maxRent } = req.query;

  try {
    const filters = {};
    
    // Non-admins only see active listings by default unless owners are viewing their own
    if (req.user.role !== 'ADMIN') {
      filters.isFilled = false;
    }

    if (req.user.role === 'OWNER') {
      // Owners view their own listings (both active and filled)
      filters.ownerId = req.user.id;
    }

    // Apply query filters
    if (location) {
      filters.location = {
        contains: String(location)
      };
    }

    if (maxRent) {
      const parsedRent = parseFloat(maxRent);
      if (!isNaN(parsedRent)) {
        filters.rent = {
          lte: parsedRent
        };
      }
    }

    const listings = await prisma.roomListing.findMany({
      where: filters,
      include: {
        owner: {
          select: { id: true, name: true, email: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    // If the user is a tenant, calculate or retrieve compatibility score for each listing
    if (req.user.role === 'TENANT') {
      const tenantProfile = await prisma.tenantProfile.findUnique({
        where: { userId: req.user.id }
      });

      if (!tenantProfile) {
        // Tenant hasn't filled profile yet
        return res.json({
          listings: listings.map(l => ({
            ...l,
            compatibility: { score: null, explanation: 'Create a profile to calculate compatibility score.' }
          })),
          profileIncomplete: true
        });
      }

      // Compute compatibility scores
      const listingsWithScores = await Promise.all(
        listings.map(async (listing) => {
          try {
            const scoreRecord = await getOrComputeCompatibility(tenantProfile.id, listing.id);
            return {
              ...listing,
              compatibility: {
                score: scoreRecord.score,
                explanation: scoreRecord.explanation,
                isFallback: scoreRecord.isFallback
              }
            };
          } catch (err) {
            console.error(`Error scoring listing ${listing.id}:`, err);
            return {
              ...listing,
              compatibility: {
                score: 0,
                explanation: 'Unable to calculate score at this time.',
                isFallback: true
              }
            };
          }
        })
      );

      // Rank by compatibility score in descending order
      listingsWithScores.sort((a, b) => b.compatibility.score - a.compatibility.score);

      return res.json({ listings: listingsWithScores, profileIncomplete: false });
    }

    // For owners or admins, just return listings (no compatibility score needed)
    res.json({ listings });
  } catch (error) {
    console.error('Error fetching listings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET single listing details
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const listing = await prisma.roomListing.findUnique({
      where: { id: req.params.id },
      include: {
        owner: {
          select: { id: true, name: true, email: true }
        }
      }
    });

    if (!listing) {
      return res.status(404).json({ error: 'Room listing not found' });
    }

    // Compute compatibility if tenant
    let compatibility = null;
    if (req.user.role === 'TENANT') {
      const tenantProfile = await prisma.tenantProfile.findUnique({
        where: { userId: req.user.id }
      });
      if (tenantProfile) {
        try {
          const scoreRecord = await getOrComputeCompatibility(tenantProfile.id, listing.id);
          compatibility = {
            score: scoreRecord.score,
            explanation: scoreRecord.explanation,
            isFallback: scoreRecord.isFallback
          };
        } catch (e) {
          console.error(e);
        }
      }
    }

    res.json({ listing, compatibility });
  } catch (error) {
    console.error('Error fetching listing:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST Create new listing (OWNER only)
router.post('/', authenticateToken, requireRole(['OWNER']), upload.single('photo'), async (req, res) => {
  const { location, rent, availableFrom, roomType, furnishingStatus } = req.body;

  if (!location || !rent || !availableFrom || !roomType || !furnishingStatus) {
    // If file was uploaded but validation fails, delete it
    if (req.file) {
      fs.unlinkSync(req.file.path);
    }
    return res.status(400).json({ error: 'All fields (location, rent, availableFrom, roomType, furnishingStatus) are required' });
  }

  const parsedRent = parseFloat(rent);
  if (isNaN(parsedRent) || parsedRent <= 0) {
    if (req.file) {
      fs.unlinkSync(req.file.path);
    }
    return res.status(400).json({ error: 'Rent must be a positive number' });
  }

  const photoUrl = req.file ? `/uploads/${req.file.filename}` : null;

  try {
    const listing = await prisma.roomListing.create({
      data: {
        ownerId: req.user.id,
        location,
        rent: parsedRent,
        availableFrom: new Date(availableFrom),
        roomType: roomType.toUpperCase(),
        furnishingStatus: furnishingStatus.toUpperCase(),
        photoUrl
      }
    });

    res.status(201).json({
      message: 'Room listing created successfully',
      listing
    });
  } catch (error) {
    console.error('Error creating listing:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH Mark listing as filled (OWNER of listing or ADMIN)
router.patch('/:id/filled', authenticateToken, async (req, res) => {
  const { isFilled } = req.body;

  if (isFilled === undefined) {
    return res.status(400).json({ error: 'isFilled property is required' });
  }

  try {
    const listing = await prisma.roomListing.findUnique({
      where: { id: req.params.id }
    });

    if (!listing) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    // Authorization guard: listing owner or Admin
    if (listing.ownerId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Forbidden: You do not own this listing' });
    }

    const updatedListing = await prisma.roomListing.update({
      where: { id: req.params.id },
      data: { isFilled: !!isFilled }
    });

    res.json({
      message: `Listing marked as ${updatedListing.isFilled ? 'filled' : 'vacant'}`,
      listing: updatedListing
    });
  } catch (error) {
    console.error('Error updating listing status:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE listing (OWNER or ADMIN)
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const listing = await prisma.roomListing.findUnique({
      where: { id: req.params.id }
    });

    if (!listing) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    if (listing.ownerId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Forbidden: You do not own this listing' });
    }

    // Delete photo if exists
    if (listing.photoUrl) {
      const filePath = path.join('.', listing.photoUrl);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await prisma.roomListing.delete({
      where: { id: req.params.id }
    });

    res.json({ message: 'Room listing deleted successfully' });
  } catch (error) {
    console.error('Error deleting listing:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
