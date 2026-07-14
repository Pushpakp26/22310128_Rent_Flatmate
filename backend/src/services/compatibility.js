import prisma from '../config/db.js';
import { getGeminiModel } from '../config/gemini.js';
import { calculateFallbackCompatibility } from '../utils/fallbackScoring.js';

export async function getOrComputeCompatibility(tenantProfileId, listingId) {
  // 1. Check database cache
  const cachedScore = await prisma.compatibilityScore.findUnique({
    where: {
      tenantProfileId_listingId: {
        tenantProfileId,
        listingId
      }
    }
  });

  if (cachedScore) {
    return cachedScore;
  }

  // 2. Fetch tenant profile and listing
  const tenantProfile = await prisma.tenantProfile.findUnique({
    where: { id: tenantProfileId }
  });

  const listing = await prisma.roomListing.findUnique({
    where: { id: listingId }
  });

  if (!tenantProfile || !listing) {
    throw new Error('Tenant profile or Room listing not found');
  }

  let result = null;

  // 3. Try Gemini LLM
  const model = getGeminiModel();
  if (model) {
    try {
      const prompt = `Given this room listing: location: "${listing.location}", rent: ${listing.rent}, room type: "${listing.roomType}", furnishing status: "${listing.furnishingStatus}" and this tenant profile: preferred location: "${tenantProfile.preferredLocation}", budget range: ${tenantProfile.minBudget} to ${tenantProfile.maxBudget}, compute a compatibility score from 0 to 100 based on budget and location match. Return JSON: { "score": number, "explanation": string }`;
      
      console.log(`[Compatibility] Requesting Gemini scoring for profile: ${tenantProfileId}, listing: ${listingId}`);
      const geminiResult = await model.generateContent(prompt);
      const text = geminiResult.response.text();
      
      // Clean up text if there are markdown blocks
      const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
      
      const parsed = JSON.parse(cleanText);
      
      if (typeof parsed.score === 'number' && parsed.explanation) {
        result = {
          score: Math.max(0, Math.min(100, Math.round(parsed.score))),
          explanation: parsed.explanation,
          isFallback: false
        };
        console.log(`[Compatibility] Gemini score successfully generated: ${result.score}`);
      } else {
        throw new Error('Gemini response format invalid');
      }
    } catch (error) {
      console.error('[Compatibility] Gemini scoring failed. Using fallback algorithm.', error);
    }
  }

  // 4. Fallback if Gemini failed or wasn't configured
  if (!result) {
    result = calculateFallbackCompatibility(tenantProfile, listing);
    console.log(`[Compatibility] Fallback score generated: ${result.score}`);
  }

  // 5. Store in database
  const scoreRecord = await prisma.compatibilityScore.create({
    data: {
      tenantProfileId,
      listingId,
      score: result.score,
      explanation: result.explanation,
      isFallback: result.isFallback
    }
  });

  return scoreRecord;
}

/**
 * Reset cache for compatibility scores. Call this when:
 * - Tenant updates their profile (delete all cached scores for this tenant profile)
 * - Owner updates room listing details (delete all cached scores for this listing)
 */
export async function invalidateTenantScores(tenantProfileId) {
  return prisma.compatibilityScore.deleteMany({
    where: { tenantProfileId }
  });
}

export async function invalidateListingScores(listingId) {
  return prisma.compatibilityScore.deleteMany({
    where: { listingId }
  });
}
