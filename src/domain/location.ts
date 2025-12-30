import { ClassType } from '../fsm/types';

/**
 * Location definition
 * Static configuration for each location L0-L5
 */
export interface Location {
  id: number; // 0-5
  name: string;
  hasLegendary: boolean;
  taskHouseCount: number;
  resourceTypes: Record<ClassType, string>;
  legendaryItem: Record<ClassType, string> | null;
}

/**
 * Resource type definitions per class
 */
const RESOURCE_TYPES: Record<ClassType, string[]> = {
  FISHER: ['common_fish', 'rare_fish', 'golden_fish', 'crystal_fish', 'legendary_fish', 'mythic_fish'],
  BREWER: ['wheat', 'hops', 'malt', 'yeast', 'golden_grain', 'mythic_grain'],
  MINER: ['iron', 'copper', 'silver', 'gold', 'diamond', 'mythic_ore'],
};

/**
 * Legendary items per class per location
 */
const LEGENDARY_ITEMS: Record<ClassType, string[]> = {
  FISHER: ['ancient_rod', 'sea_crown', 'leviathan_scale', 'poseidon_trident', 'ocean_heart'],
  BREWER: ['golden_barrel', 'master_recipe', 'eternal_yeast', 'dionysus_chalice', 'ambrosia_flask'],
  MINER: ['diamond_pickaxe', 'earth_core', 'titan_hammer', 'midas_glove', 'world_stone'],
};

/**
 * Create location configuration
 */
function createLocation(id: number): Location {
  const isL0 = id === 0;

  const resourceTypes: Record<ClassType, string> = {
    FISHER: RESOURCE_TYPES.FISHER[id],
    BREWER: RESOURCE_TYPES.BREWER[id],
    MINER: RESOURCE_TYPES.MINER[id],
  };

  const legendaryItem: Record<ClassType, string> | null = isL0
    ? null
    : {
        FISHER: LEGENDARY_ITEMS.FISHER[id - 1],
        BREWER: LEGENDARY_ITEMS.BREWER[id - 1],
        MINER: LEGENDARY_ITEMS.MINER[id - 1],
      };

  return {
    id,
    name: `L${id}`,
    hasLegendary: !isL0,
    taskHouseCount: 4,
    resourceTypes,
    legendaryItem,
  };
}

/**
 * All locations (L0-L5)
 */
export const LOCATIONS: Location[] = [
  createLocation(0),
  createLocation(1),
  createLocation(2),
  createLocation(3),
  createLocation(4),
  createLocation(5),
];

/**
 * Get location by ID
 */
export function getLocation(id: number): Location | undefined {
  return LOCATIONS.find((loc) => loc.id === id);
}

/**
 * Get resource type for player class at location
 */
export function getResourceType(locationId: number, playerClass: ClassType): string | undefined {
  const location = getLocation(locationId);
  return location?.resourceTypes[playerClass];
}

/**
 * Get legendary item for player class at location
 */
export function getLegendaryItem(locationId: number, playerClass: ClassType): string | undefined {
  const location = getLocation(locationId);
  return location?.legendaryItem?.[playerClass];
}
