/**
 * Fallback scoring algorithm for tenant-room compatibility.
 * Calculated out of 100 points:
 * - Budget Compatibility: Max 50 points
 * - Location Compatibility: Max 50 points
 */
export function calculateFallbackCompatibility(tenantProfile, listing) {
  const { minBudget, maxBudget, preferredLocation } = tenantProfile;
  const { rent, location } = listing;

  let budgetScore = 0;
  let budgetExplanation = '';

  // 1. Budget scoring (max 50 points)
  if (rent >= minBudget && rent <= maxBudget) {
    budgetScore = 50;
    budgetExplanation = `The rent ($${rent}) perfectly fits within your budget range of $${minBudget} - $${maxBudget}.`;
  } else if (rent < minBudget) {
    // Under budget is fine, slightly lower weight since they might get a lower quality room or it's sub-optimal, but still good
    budgetScore = 45;
    budgetExplanation = `The rent ($${rent}) is below your budget range ($${minBudget} - $${maxBudget}), offering good savings.`;
  } else {
    // Over budget penalty
    const excess = rent - maxBudget;
    const excessPercentage = excess / maxBudget;
    const penalty = Math.min(50, Math.round(excessPercentage * 100)); // 10% over is 10 points penalty
    budgetScore = Math.max(0, 50 - penalty);
    budgetExplanation = `The rent ($${rent}) exceeds your maximum budget of $${maxBudget} by ${Math.round(excessPercentage * 100)}%.`;
  }

  // 2. Location scoring (max 50 points)
  let locationScore = 0;
  let locationExplanation = '';

  const cleanPrefLoc = preferredLocation.trim().toLowerCase();
  const cleanListLoc = location.trim().toLowerCase();

  if (cleanPrefLoc === cleanListLoc) {
    locationScore = 50;
    locationExplanation = `The room is in your preferred location (${preferredLocation}).`;
  } else if (cleanListLoc.includes(cleanPrefLoc) || cleanPrefLoc.includes(cleanListLoc)) {
    locationScore = 35;
    locationExplanation = `The room location (${location}) is in or very close to your preferred area (${preferredLocation}).`;
  } else {
    // Token-based overlapping match
    const prefTokens = cleanPrefLoc.split(/[\s,]+/).filter(t => t.length > 2);
    const listTokens = cleanListLoc.split(/[\s,]+/).filter(t => t.length > 2);
    
    let hasOverlap = false;
    for (const pT of prefTokens) {
      if (listTokens.some(lT => lT.includes(pT) || pT.includes(lT))) {
        hasOverlap = true;
        break;
      }
    }

    if (hasOverlap) {
      locationScore = 20;
      locationExplanation = `The room is in a neighboring or partially matching area to your preference.`;
    } else {
      locationScore = 10;
      locationExplanation = `The room location (${location}) does not match your preferred location (${preferredLocation}).`;
    }
  }

  const score = budgetScore + locationScore;
  const explanation = `${budgetExplanation} ${locationExplanation} (Note: This score and explanation were calculated by the system fallback compatibility algorithm).`;

  return {
    score,
    explanation,
    isFallback: true
  };
}
