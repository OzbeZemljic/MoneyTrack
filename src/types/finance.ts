export type TransactionType = 'income' | 'expense';

export interface Category {
  id: number;
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
}

export interface Transaction {
  id: number;
  amount: number;
  type: TransactionType;
  category_id: number;
  category_name?: string;
  category_color?: string;
  category_icon?: string;
  date: string;
  description: string;
  created_at: string;
}

export interface Budget {
  id: number;
  amount: number;
  month: number;
  year: number;
}

export interface SavingsGoal {
  id: number;
  name: string;
  target_amount: number;
  saved_amount: number;
  deadline: string;
  created_at: string;
}

export interface ExchangeRateRecord {
  id: number;
  base_currency: string;
  target_currency: string;
  rate: number;
  source: string;
  updated_at: string;
}
