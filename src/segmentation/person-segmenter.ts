// Stub, owned by Phase 04: never finds a person.
import type { PersonSegmenter } from '../contracts'

export async function createPersonSegmenter(): Promise<PersonSegmenter> {
  return { segment: () => null, close() {} }
}
