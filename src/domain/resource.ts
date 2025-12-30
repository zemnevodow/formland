/**
 * Player resource inventory
 */
export interface PlayerResources {
  playerId: string;
  resources: ResourceEntry[];
}

/**
 * Single resource entry
 */
export interface ResourceEntry {
  resourceType: string;
  amount: number;
}

/**
 * Create empty resource inventory
 */
export function createPlayerResources(playerId: string): PlayerResources {
  return {
    playerId,
    resources: [],
  };
}

/**
 * Add resources to inventory
 */
export function addResource(
  inventory: PlayerResources,
  resourceType: string,
  amount: number
): PlayerResources {
  const existing = inventory.resources.find((r) => r.resourceType === resourceType);

  if (existing) {
    existing.amount += amount;
  } else {
    inventory.resources.push({ resourceType, amount });
  }

  return inventory;
}

/**
 * Remove resources from inventory
 * Returns true if successful, false if insufficient
 */
export function removeResource(
  inventory: PlayerResources,
  resourceType: string,
  amount: number
): boolean {
  const existing = inventory.resources.find((r) => r.resourceType === resourceType);

  if (!existing || existing.amount < amount) {
    return false;
  }

  existing.amount -= amount;

  // Remove entry if zero
  if (existing.amount === 0) {
    inventory.resources = inventory.resources.filter((r) => r.resourceType !== resourceType);
  }

  return true;
}

/**
 * Check if player has enough resources
 */
export function hasResources(
  inventory: PlayerResources,
  resourceType: string,
  amount: number
): boolean {
  const existing = inventory.resources.find((r) => r.resourceType === resourceType);
  return existing ? existing.amount >= amount : false;
}

/**
 * Get resource amount
 */
export function getResourceAmount(inventory: PlayerResources, resourceType: string): number {
  const existing = inventory.resources.find((r) => r.resourceType === resourceType);
  return existing?.amount ?? 0;
}
