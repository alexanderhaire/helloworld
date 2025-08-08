
import { Character, IDatabaseAdapter } from "@elizaos/core";

// Simple cache implementation for compatibility
class SimpleCacheManager {
  constructor(private adapter: any, private characterId: string) {}
  
  async get(key: string) {
    // Simple implementation - in a real scenario you might want to implement actual caching
    return null;
  }
  
  async set(key: string, value: any) {
    // Simple implementation
    return;
  }
  
  async delete(key: string) {
    return;
  }
}

export function initializeDbCache(
  character: Character,
  db: IDatabaseAdapter
) {
  const cache = new SimpleCacheManager(db, character.id);
  return cache;
}