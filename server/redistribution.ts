import type {
  DonationCentre,
  RedistributionAllocationItem,
  RedistributionPlanResponse,
} from '../src/types.ts';

function categoryMatches(acceptedCategories: string, targetCategory: string): boolean {
  const normTarget = targetCategory.trim().toLowerCase();
  const tokens = acceptedCategories
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  return tokens.includes('all') || tokens.includes('general') || tokens.includes(normTarget);
}

/**
 * Greedy redistribution matching algorithm:
 * 1. Validate surplus & food safety confirmation.
 * 2. Check category suitability and available capacity per donation centre.
 * 3. Compute suitability score combining exact category match and proximity.
 * 4. Rank suitable centres by distance (closest first) & suitability.
 * 5. Allocate min(remainingSurplus, requiredKg, availableCapacityKg) without exceeding surplus.
 */
export function computeGreedyRedistributionPlan(
  centres: DonationCentre[],
  surplusInputKg: number,
  foodCategory: string,
  safetyConfirmed: boolean
): RedistributionPlanResponse {
  const surplus = Math.max(0, Number(surplusInputKg));

  const evaluated = centres.map((c) => {
    const matchesCategory = categoryMatches(c.accepted_categories, foodCategory);
    const hasCapacity = c.available_capacity_kg > 0 && c.required_kg > 0;
    const isExactMatch = c.accepted_categories
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .includes(foodCategory.trim().toLowerCase());

    // Suitability score (0-100) for deterministic ranking alongside distance
    const proximityScore = Math.max(0, 60 - c.distance_km * 6);
    const categoryScore = isExactMatch ? 25 : matchesCategory ? 15 : 0;
    const capacityNeedScore = hasCapacity ? Math.min(15, (Math.min(c.required_kg, c.available_capacity_kg) / 15) * 15) : 0;
    const suitabilityScore = Number((proximityScore + categoryScore + capacityNeedScore).toFixed(1));

    return {
      centre: c,
      matchesCategory,
      hasCapacity,
      suitabilityScore,
    };
  });

  // Sort eligible centres by shortest distance first, then highest suitability score
  const sorted = [...evaluated].sort((a, b) => {
    const aEligible = a.matchesCategory && a.hasCapacity ? 1 : 0;
    const bEligible = b.matchesCategory && b.hasCapacity ? 1 : 0;
    if (aEligible !== bEligible) return bEligible - aEligible;
    if (Math.abs(a.centre.distance_km - b.centre.distance_km) > 0.01) {
      return a.centre.distance_km - b.centre.distance_km;
    }
    return b.suitabilityScore - a.suitabilityScore;
  });

  let remaining = safetyConfirmed ? surplus : 0;
  let totalAllocated = 0;

  const allocations: RedistributionAllocationItem[] = sorted.map(({ centre, matchesCategory, hasCapacity, suitabilityScore }) => {
    let allocatedKg = 0;
    let status: RedistributionAllocationItem['status'];

    if (!matchesCategory) {
      status = 'Category Mismatch';
    } else if (!hasCapacity) {
      status = 'Capacity Full';
    } else if (remaining <= 0) {
      status = 'Surplus Exhausted';
    } else {
      const maxForCentre = Math.min(centre.required_kg, centre.available_capacity_kg);
      allocatedKg = Number(Math.min(remaining, maxForCentre).toFixed(2));
      remaining = Number((remaining - allocatedKg).toFixed(2));
      totalAllocated = Number((totalAllocated + allocatedKg).toFixed(2));
      status = allocatedKg >= centre.required_kg - 0.01 ? 'Allocated' : 'Partial Allocation';
    }

    return {
      centreId: centre.id,
      centreName: centre.name,
      location: centre.location,
      contact: centre.contact,
      acceptedCategories: centre.accepted_categories,
      distanceKm: centre.distance_km,
      requiredKg: centre.required_kg,
      availableCapacityKg: centre.available_capacity_kg,
      maxCapacityKg: centre.max_capacity_kg,
      suitabilityScore,
      allocatedKg,
      status,
    };
  });

  return {
    surplusInputKg: Number(surplus.toFixed(2)),
    foodCategory,
    safetyConfirmed,
    totalAllocatedKg: totalAllocated,
    remainingSurplusKg: safetyConfirmed ? remaining : Number(surplus.toFixed(2)),
    allocations,
  };
}
