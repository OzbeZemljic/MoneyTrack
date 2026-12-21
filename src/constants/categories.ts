import { TransactionType } from '../types/finance';

export interface SeedCategory {
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
}

export const INITIAL_CATEGORIES: SeedCategory[] = [
  // Prihodki
  { name: 'Plača', type: 'income', color: '#22C55E', icon: 'cash-outline' },
  { name: 'Štipendija', type: 'income', color: '#16A34A', icon: 'school-outline' },
  { name: 'Darila', type: 'income', color: '#10B981', icon: 'gift-outline' },
  { name: 'Dodatno delo', type: 'income', color: '#059669', icon: 'briefcase-outline' },
  { name: 'Drugo', type: 'income', color: '#047857', icon: 'ellipsis-horizontal-circle-outline' },

  // Stroški
  { name: 'Hrana', type: 'expense', color: '#EF4444', icon: 'fast-food-outline' },
  { name: 'Prevoz', type: 'expense', color: '#253B63', icon: 'bus-outline' },
  { name: 'Nakupovanje', type: 'expense', color: '#F59E0B', icon: 'bag-handle-outline' },
  { name: 'Zabava', type: 'expense', color: '#8B5CF6', icon: 'game-controller-outline' },
  { name: 'Položnice', type: 'expense', color: '#DC2626', icon: 'receipt-outline' },
  { name: 'Stanovanje', type: 'expense', color: '#14213D', icon: 'home-outline' },
  { name: 'Zdravje', type: 'expense', color: '#EC4899', icon: 'medkit-outline' },
  { name: 'Naročnine', type: 'expense', color: '#6366F1', icon: 'repeat-outline' },
  { name: 'Drugo', type: 'expense', color: '#374151', icon: 'ellipsis-horizontal-circle-outline' },
];
