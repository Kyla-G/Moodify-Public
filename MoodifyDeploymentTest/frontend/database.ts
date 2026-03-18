// import * as SQLite from 'expo-sqlite';

// export const db = SQLite.openDatabaseAsync('moodify.db');

import { openDatabaseAsync, SQLiteDatabase } from 'expo-sqlite';

let dbInstance: SQLiteDatabase | null = null;

const getDb = async (): Promise<SQLiteDatabase> => {
  if (!dbInstance) {
    dbInstance = await openDatabaseAsync('Moodify.db');
  }
  return dbInstance;
};

export const execAsync = async (sql: string): Promise<void> => {
  const db: SQLiteDatabase = await getDb();

  try {
    await db.execAsync(sql);
  } catch (error) {
    console.error('SQL error during execAsync:', error);
    throw error;
  }
};



export const createDb = async (): Promise<void> => {
  console.log('Creating database tables if needed');

  await execAsync(`
    CREATE TABLE IF NOT EXISTS user_tbl (
      user_id INTEGER PRIMARY KEY AUTOINCREMENT,
      nickname TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS mood_entry (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    mood TEXT NOT NULL,
    emotions TEXT NOT NULL, -- store JSON string of array
    journal TEXT,
    logged_date TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    timestamp INTEGER,
    FOREIGN KEY (user_id) REFERENCES user_tbl(user_id)
  );

  `);

  

  console.log('Database setup complete');
};
