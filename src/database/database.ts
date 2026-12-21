import * as SQLite from 'expo-sqlite';
import { INITIAL_CATEGORIES } from '../constants/categories';
import { Budget, Category, ExchangeRateRecord, SavingsGoal, Transaction, TransactionType } from '../types/finance';

let dbInstance: SQLite.SQLiteDatabase | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) {
    return dbInstance;
  }
  const db = await SQLite.openDatabaseAsync('moneytrack.db');
  dbInstance = db;
  await initializeDatabase(db);
  return db;
}

export async function initializeDatabase(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
      color TEXT NOT NULL,
      icon TEXT NOT NULL,
      UNIQUE(name, type)
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount INTEGER NOT NULL CHECK(amount > 0),
      type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
      category_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS budgets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount INTEGER NOT NULL CHECK(amount >= 0),
      month INTEGER NOT NULL CHECK(month >= 1 AND month <= 12),
      year INTEGER NOT NULL,
      UNIQUE(month, year)
    );

    CREATE TABLE IF NOT EXISTS savings_goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      target_amount INTEGER NOT NULL CHECK(target_amount > 0),
      saved_amount INTEGER NOT NULL DEFAULT 0 CHECK(saved_amount >= 0),
      deadline TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS exchange_rates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      base_currency TEXT NOT NULL,
      target_currency TEXT NOT NULL,
      rate REAL NOT NULL CHECK(rate > 0),
      source TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(base_currency, target_currency, source)
    );
  `);

  for (const cat of INITIAL_CATEGORIES) {
    await db.runAsync(
      `INSERT OR IGNORE INTO categories (name, type, color, icon) VALUES (?, ?, ?, ?)`,
      [cat.name, cat.type, cat.color, cat.icon]
    );
  }
}

export async function getCategoriesByType(type?: TransactionType): Promise<Category[]> {
  const db = await getDatabase();
  if (type) {
    return db.getAllAsync<Category>(
      `SELECT id, name, type, color, icon FROM categories WHERE type = ? ORDER BY id ASC`,
      [type]
    );
  }
  return db.getAllAsync<Category>(`SELECT id, name, type, color, icon FROM categories ORDER BY id ASC`);
}

export async function insertTransaction(input: {
  amountCents: number;
  type: TransactionType;
  categoryId: number;
  date: string;
  description: string;
}): Promise<number> {
  const db = await getDatabase();
  const createdAt = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO transactions (amount, type, category_id, date, description, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [input.amountCents, input.type, input.categoryId, input.date, input.description.trim(), createdAt]
  );
  return result.lastInsertRowId;
}

export async function updateTransactionById(
  id: number,
  input: {
    amountCents: number;
    type: TransactionType;
    categoryId: number;
    date: string;
    description: string;
  }
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE transactions
     SET amount = ?, type = ?, category_id = ?, date = ?, description = ?
     WHERE id = ?`,
    [input.amountCents, input.type, input.categoryId, input.date, input.description.trim(), id]
  );
}

export async function deleteTransactionById(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM transactions WHERE id = ?`, [id]);
}

export async function getTransactionsWithCategory(): Promise<Transaction[]> {
  const db = await getDatabase();
  return db.getAllAsync<Transaction>(
    `SELECT
       t.id,
       t.amount,
       t.type,
       t.category_id,
       t.date,
       t.description,
       t.created_at,
       c.name AS category_name,
       c.color AS category_color,
       c.icon AS category_icon
     FROM transactions t
     INNER JOIN categories c ON t.category_id = c.id
     ORDER BY t.date DESC, t.id DESC`
  );
}

export async function upsertBudget(month: number, year: number, amountCents: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO budgets (amount, month, year) VALUES (?, ?, ?)
     ON CONFLICT(month, year) DO UPDATE SET amount = excluded.amount`,
    [amountCents, month, year]
  );
}

export async function getBudgetForMonth(month: number, year: number): Promise<Budget | null> {
  const db = await getDatabase();
  return db.getFirstAsync<Budget>(
    `SELECT id, amount, month, year FROM budgets WHERE month = ? AND year = ?`,
    [month, year]
  );
}

export async function getSavingsGoals(): Promise<SavingsGoal[]> {
  const db = await getDatabase();
  return db.getAllAsync<SavingsGoal>(
    `SELECT id, name, target_amount, saved_amount, deadline, created_at FROM savings_goals ORDER BY id DESC`
  );
}

export async function upsertExchangeRate(record: Omit<ExchangeRateRecord, 'id'>): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO exchange_rates (base_currency, target_currency, rate, source, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(base_currency, target_currency, source)
     DO UPDATE SET rate = excluded.rate, updated_at = excluded.updated_at`,
    [record.base_currency, record.target_currency, record.rate, record.source, record.updated_at]
  );
}
