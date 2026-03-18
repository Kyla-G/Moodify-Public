import AsyncStorage from '@react-native-async-storage/async-storage';
import { format } from 'date-fns';
import { MoodEntry } from './moodService';

// Re-export the MoodEntry type for use in other files
export type { MoodEntry };

// Storage key for mood entries
const MOOD_ENTRIES_KEY = 'mood_entries';

/**
 * Helper function to deduplicate entries
 * This removes any duplicate entries that might exist in storage
 */
const deduplicateEntries = (entries: MoodEntry[]): MoodEntry[] => {
  // Use a map to track entries by ID
  const entryMap = new Map<string, MoodEntry>();
  
  // Process entries in reverse order (oldest first) to ensure newest entry for each ID is kept
  [...entries].reverse().forEach(entry => {
    entryMap.set(entry.entry_id, entry);
  });
  
  // Convert back to array and sort by timestamp (newest first)
  return Array.from(entryMap.values())
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
};

/**
 * Get all mood entries from AsyncStorage
 */
export const getLocalMoodEntries = async (): Promise<MoodEntry[]> => {
  try {
    const entriesJson = await AsyncStorage.getItem(MOOD_ENTRIES_KEY);
    if (!entriesJson) return [];
    
    const entries = JSON.parse(entriesJson);
    
    // Deduplicate entries when retrieving them
    const deduplicatedEntries = deduplicateEntries(entries);
    
    // If we found duplicates, update storage
    if (deduplicatedEntries.length !== entries.length) {
      await AsyncStorage.setItem(MOOD_ENTRIES_KEY, JSON.stringify(deduplicatedEntries));
      console.log(`Removed ${entries.length - deduplicatedEntries.length} duplicate entries`);
    }
    
    return deduplicatedEntries;
  } catch (error) {
    console.error('Error getting local mood entries:', error);
    return [];
  }
};

/**
 * Add a new mood entry to AsyncStorage
 * Modified to support multiple entries per day and prevent duplicates
 */
export const addLocalMoodEntry = async (
  mood: string,
  emotions: string[],
  journal: string = '',
  date: Date = new Date(),
  userId: string = 'local_user'
): Promise<MoodEntry | null> => {
  try {
    // Generate a unique ID using timestamp and random string
    const uniqueId = `${date.getTime()}_${Math.random().toString(36).substring(2, 9)}`;
    
    // Get existing entries
    const existingEntries = await getLocalMoodEntries();
    
    // Check if there's an entry with the exact same timestamp
    // This helps prevent duplicates from multiple save operations
    const exactTimeMatch = existingEntries.find(entry => 
      entry.timestamp === date.getTime() && 
      entry.user_id === userId
    );
    
    // If there's an exact time match, update that entry instead
    if (exactTimeMatch) {
      console.log("Found existing entry with same timestamp, updating instead of creating new one");
      return updateLocalMoodEntry(exactTimeMatch.entry_id, {
        mood: mood.toLowerCase(),
        emotions: emotions,
        journal,
      });
    }
    
    // Create entry object with unique ID
    const entry: MoodEntry = {
      entry_id: uniqueId, 
      user_id: userId,
      mood: mood.toLowerCase(),
      emotions: emotions,
      journal,
      logged_date: date.toISOString(),
      timestamp: date.getTime(), // Store full timestamp
      formattedDate: format(date, 'yyyy-MM-dd'),
      created_at: new Date().toISOString()
    };
    
    // Always add as a new entry - don't replace existing entries for the same day
    const newEntries = [entry, ...existingEntries];
    
    // Save to AsyncStorage
    await AsyncStorage.setItem(MOOD_ENTRIES_KEY, JSON.stringify(newEntries));
    
    return entry;
  } catch (error) {
    console.error('Error adding local mood entry:', error);
    return null;
  }
};

/**
 * Get a mood entry by date
 * Modified to return the latest entry for a given date
 */
export const getLocalMoodEntryByDate = async (dateStr: string): Promise<MoodEntry | null> => {
  try {
    const entries = await getLocalMoodEntries();
    
    // Filter entries by the given date
    const dateEntries = entries.filter(e => 
      e.formattedDate === dateStr || format(new Date(e.logged_date), 'yyyy-MM-dd') === dateStr
    );
    
    // Return the most recent entry if multiple exist for this date
    if (dateEntries.length > 0) {
      // Sort by timestamp descending and return the first one
      dateEntries.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      return dateEntries[0];
    }
    
    return null;
  } catch (error) {
    console.error('Error getting local mood entry by date:', error);
    return null;
  }
};

/**
 * Delete a mood entry
 */
export const deleteLocalMoodEntry = async (entryId: string): Promise<boolean> => {
  try {
    const entries = await getLocalMoodEntries();
    const filteredEntries = entries.filter(e => e.entry_id !== entryId);
    
    if (filteredEntries.length === entries.length) {
      return false; // No entry was removed
    }
    
    await AsyncStorage.setItem(MOOD_ENTRIES_KEY, JSON.stringify(filteredEntries));
    return true;
  } catch (error) {
    console.error('Error deleting local mood entry:', error);
    return false;
  }
};

/**
 * Update a mood entry
 */
export const updateLocalMoodEntry = async (
  entryId: string,
  updates: Partial<MoodEntry>
): Promise<MoodEntry | null> => {
  try {
    const entries = await getLocalMoodEntries();
    const entryIndex = entries.findIndex(e => e.entry_id === entryId);
    
    if (entryIndex === -1) {
      return null;
    }
    
    // Update entry
    entries[entryIndex] = {
      ...entries[entryIndex],
      ...updates
    };
    
    // Save all entries
    await AsyncStorage.setItem(MOOD_ENTRIES_KEY, JSON.stringify(entries));
    
    return entries[entryIndex];
  } catch (error) {
    console.error('Error updating local mood entry:', error);
    return null;
  }
};

/**
 * Get mood entries formatted for calendar
 */
export const getLocalMoodEntriesForCalendar = async () => {
  try {
    const entries = await getLocalMoodEntries();
    return entries.map(entry => ({
      mood: entry.mood.charAt(0).toUpperCase() + entry.mood.slice(1),
      date: entry.formattedDate
    }));
  } catch (error) {
    console.error('Error getting local mood entries for calendar:', error);
    return [];
  }
};

/**
 * Clear all mood entries (for testing/debugging)
 */
export const clearAllMoodEntries = async (): Promise<boolean> => {
  try {
    await AsyncStorage.setItem(MOOD_ENTRIES_KEY, JSON.stringify([]));
    return true;
  } catch (error) {
    console.error('Error clearing mood entries:', error);
    return false;
  }
};