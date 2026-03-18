import { EventEmitter } from "events";

export const MOOD_ENTRY_CHANGED_EVENT = "moodEntryChanged";
const emitter = new EventEmitter();

export function emitMoodEntryChanged() {
  emitter.emit(MOOD_ENTRY_CHANGED_EVENT);
}

export function onMoodEntryChanged(callback: () => void) {
  emitter.on(MOOD_ENTRY_CHANGED_EVENT, callback);
  return () => emitter.off(MOOD_ENTRY_CHANGED_EVENT, callback);
} 