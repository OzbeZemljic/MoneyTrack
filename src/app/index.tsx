import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Colors } from '../constants/colors';
import {
  deleteTransactionById,
  getCategoriesByType,
  getTransactionsWithCategory,
  insertTransaction,
  updateTransactionById,
} from '../database/database';
import { Category, Transaction, TransactionType } from '../types/finance';
import { eurosToCents, formatEurFromCents } from '../utils/currencyUtils';

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function HomeScreen() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Stanje modala za dodajanje / urejanje transakcije
  const [modalVisible, setModalVisible] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [dateInput, setDateInput] = useState(getTodayIsoDate());
  const [descriptionInput, setDescriptionInput] = useState('');
  const [saving, setSaving] = useState(false);

  const loadTransactions = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      const rows = await getTransactionsWithCategory();
      setTransactions(rows);
    } catch (err) {
      console.error('Napaka pri branju transakcij:', err);
      Alert.alert('Napaka', 'Transakcij ni bilo mogoče naložiti.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadTransactions(false);
    }, [loadTransactions])
  );

  const loadCategoriesForType = async (type: TransactionType, preferredCategoryId?: number) => {
    const cats = await getCategoriesByType(type);
    setCategories(cats);
    if (preferredCategoryId && cats.some((c) => c.id === preferredCategoryId)) {
      setSelectedCategoryId(preferredCategoryId);
    } else if (cats.length > 0) {
      setSelectedCategoryId(cats[0].id);
    } else {
      setSelectedCategoryId(null);
    }
  };

  const openAddModal = async () => {
    setEditingTx(null);
    setTxType('expense');
    setAmountInput('');
    setDateInput(getTodayIsoDate());
    setDescriptionInput('');
    setModalVisible(true);
    await loadCategoriesForType('expense');
  };

  const openEditModal = async (tx: Transaction) => {
    setEditingTx(tx);
    setTxType(tx.type);
    setAmountInput((tx.amount / 100).toFixed(2).replace('.', ','));
    setDateInput(tx.date);
    setDescriptionInput(tx.description ?? '');
    setModalVisible(true);
    await loadCategoriesForType(tx.type, tx.category_id);
  };

  const handleChangeType = async (nextType: TransactionType) => {
    if (nextType === txType) return;
    setTxType(nextType);
    await loadCategoriesForType(nextType);
  };

  const handleSaveTransaction = async () => {
    const normalized = amountInput.replace(',', '.').trim();
    const parsedEuros = Number(normalized);

    if (!Number.isFinite(parsedEuros) || parsedEuros <= 0) {
      Alert.alert('Neveljaven znesek', 'Vnesi znesek v evrih, večji od 0 (npr. 12,50).');
      return;
    }

    if (!selectedCategoryId) {
      Alert.alert('Manjka kategorija', 'Izberi kategorijo transakcije.');
      return;
    }

    const trimmedDate = dateInput.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      Alert.alert('Neveljaven datum', 'Datum naj bo v obliki LLLL-MM-DD (npr. 2026-12-21).');
      return;
    }

    const amountCents = eurosToCents(parsedEuros);
    if (amountCents <= 0) {
      Alert.alert('Neveljaven znesek', 'Znesek mora biti vsaj 0,01 €.');
      return;
    }

    try {
      setSaving(true);
      if (editingTx) {
        await updateTransactionById(editingTx.id, {
          amountCents,
          type: txType,
          categoryId: selectedCategoryId,
          date: trimmedDate,
          description: descriptionInput,
        });
      } else {
        await insertTransaction({
          amountCents,
          type: txType,
          categoryId: selectedCategoryId,
          date: trimmedDate,
          description: descriptionInput,
        });
      }
      setModalVisible(false);
      await loadTransactions(false);
    } catch (err) {
      console.error('Napaka pri shranjevanju transakcije:', err);
      Alert.alert('Napaka', 'Transakcije ni bilo mogoče shraniti.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTransaction = (tx: Transaction) => {
    Alert.alert(
      'Izbriši transakcijo',
      `Ali res želiš izbrisati transakcijo (${formatEurFromCents(tx.amount)})?`,
      [
        { text: 'Prekliči', style: 'cancel' },
        {
          text: 'Izbriši',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteTransactionById(tx.id);
              await loadTransactions(false);
            } catch (err) {
              console.error('Napaka pri brisanju transakcije:', err);
              Alert.alert('Napaka', 'Transakcije ni bilo mogoče izbrisati.');
            }
          },
        },
      ]
    );
  };

  // Izračun stanja v centih
  const totalIncomeCents = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpenseCents = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const balanceCents = totalIncomeCents - totalExpenseCents;

  return (
    <View style={styles.container}>
      {/* Povzetek stanja */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>Skupno stanje</Text>
        <Text
          style={[
            styles.balanceText,
            { color: balanceCents < 0 ? Colors.red : Colors.white },
          ]}
        >
          {formatEurFromCents(balanceCents)}
        </Text>

        <View style={styles.summaryRow}>
          <View style={styles.summaryBox}>
            <Text style={styles.miniLabel}>Prihodki</Text>
            <Text style={styles.incomeText}>+{formatEurFromCents(totalIncomeCents)}</Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={styles.miniLabel}>Stroški</Text>
            <Text style={styles.expenseText}>-{formatEurFromCents(totalExpenseCents)}</Text>
          </View>
        </View>
      </View>

      {/* Glava seznama */}
      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>Transakcije</Text>
        <Pressable style={styles.addButton} onPress={openAddModal}>
          <Ionicons name="add" size={20} color={Colors.white} />
          <Text style={styles.addButtonText}>Dodaj</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.navy} />
        </View>
      ) : (
        <FlatList
          data={transactions}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadTransactions(true)} />
          }
          contentContainerStyle={
            transactions.length === 0 ? styles.emptyContainer : styles.listContent
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              Še ni zabeleženih transakcij. Tapni »Dodaj« za prvo transakcijo.
            </Text>
          }
          renderItem={({ item }) => {
            const isIncome = item.type === 'income';
            return (
              <View style={styles.txCard}>
                <View
                  style={[
                    styles.iconBadge,
                    { backgroundColor: `${item.category_color ?? Colors.navyLight}20` },
                  ]}
                >
                  <Ionicons
                    name={(item.category_icon as keyof typeof Ionicons.glyphMap) || 'wallet-outline'}
                    size={22}
                    color={item.category_color ?? Colors.navy}
                  />
                </View>

                <View style={styles.txInfo}>
                  <Text style={styles.txCategory}>{item.category_name ?? 'Kategorija'}</Text>
                  <Text style={styles.txSub}>
                    {item.date}
                    {item.description ? ` • ${item.description}` : ''}
                  </Text>
                </View>

                <View style={styles.txRight}>
                  <Text
                    style={[
                      styles.txAmount,
                      { color: isIncome ? Colors.green : Colors.red },
                    ]}
                  >
                    {isIncome ? '+' : '-'}
                    {formatEurFromCents(item.amount)}
                  </Text>

                  <View style={styles.actionsRow}>
                    <Pressable
                      onPress={() => openEditModal(item)}
                      hitSlop={8}
                      style={styles.iconBtn}
                    >
                      <Ionicons name="pencil-outline" size={18} color={Colors.navyLight} />
                    </Pressable>
                    <Pressable
                      onPress={() => handleDeleteTransaction(item)}
                      hitSlop={8}
                      style={styles.iconBtn}
                    >
                      <Ionicons name="trash-outline" size={18} color={Colors.red} />
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}

      {/* Modal za dodajanje / urejanje */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingTx ? 'Uredi transakcijo' : 'Nova transakcija'}
            </Text>

            {/* Tip: Strošek / Prihodek */}
            <View style={styles.typeSwitch}>
              <Pressable
                style={[
                  styles.typeBtn,
                  txType === 'expense' && { backgroundColor: Colors.red },
                ]}
                onPress={() => handleChangeType('expense')}
              >
                <Text
                  style={[
                    styles.typeBtnText,
                    txType === 'expense' && styles.typeBtnTextActive,
                  ]}
                >
                  Strošek
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.typeBtn,
                  txType === 'income' && { backgroundColor: Colors.green },
                ]}
                onPress={() => handleChangeType('income')}
              >
                <Text
                  style={[
                    styles.typeBtnText,
                    txType === 'income' && styles.typeBtnTextActive,
                  ]}
                >
                  Prihodek
                </Text>
              </Pressable>
            </View>

            <Text style={styles.inputLabel}>Znesek (€)</Text>
            <TextInput
              style={styles.input}
              placeholder="npr. 15,50"
              placeholderTextColor={Colors.grayMuted}
              keyboardType="decimal-pad"
              value={amountInput}
              onChangeText={setAmountInput}
            />

            <Text style={styles.inputLabel}>Kategorija</Text>
            <View style={styles.categoryWrap}>
              {categories.map((cat) => {
                const active = cat.id === selectedCategoryId;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setSelectedCategoryId(cat.id)}
                    style={[
                      styles.categoryChip,
                      active && {
                        borderColor: cat.color,
                        backgroundColor: `${cat.color}18`,
                      },
                    ]}
                  >
                    <Ionicons
                      name={(cat.icon as keyof typeof Ionicons.glyphMap) || 'pricetag-outline'}
                      size={16}
                      color={active ? cat.color : Colors.grayDark}
                    />
                    <Text
                      style={[
                        styles.categoryChipText,
                        active && { color: cat.color, fontWeight: '700' },
                      ]}
                    >
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.inputLabel}>Datum (LLLL-MM-DD)</Text>
            <TextInput
              style={styles.input}
              placeholder="2026-12-21"
              placeholderTextColor={Colors.grayMuted}
              value={dateInput}
              onChangeText={setDateInput}
            />

            <Text style={styles.inputLabel}>Opis (neobvezno)</Text>
            <TextInput
              style={styles.input}
              placeholder="npr. Kosilo ali avtobusna vozovnica"
              placeholderTextColor={Colors.grayMuted}
              value={descriptionInput}
              onChangeText={setDescriptionInput}
            />

            <View style={styles.modalButtons}>
              <Pressable
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
                disabled={saving}
              >
                <Text style={styles.cancelBtnText}>Prekliči</Text>
              </Pressable>

              <Pressable
                style={[styles.saveBtn, saving && { opacity: 0.6 }]}
                onPress={handleSaveTransaction}
                disabled={saving}
              >
                <Text style={styles.saveBtnText}>
                  {saving ? 'Shranjevanje...' : 'Shrani'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.grayLight,
    padding: 16,
  },
  summaryCard: {
    backgroundColor: Colors.navy,
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
  },
  summaryLabel: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
  },
  balanceText: {
    fontSize: 30,
    fontWeight: '800',
    marginTop: 4,
    marginBottom: 14,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 12,
  },
  summaryBox: {
    flex: 1,
    backgroundColor: Colors.navyLight,
    borderRadius: 12,
    padding: 10,
  },
  miniLabel: {
    color: '#E2E8F0',
    fontSize: 12,
  },
  incomeText: {
    color: Colors.green,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
  },
  expenseText: {
    color: '#FCA5A5',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  listTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.navy,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.navy,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addButtonText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 14,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingBottom: 24,
    gap: 10,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  emptyText: {
    color: Colors.grayMuted,
    textAlign: 'center',
    fontSize: 14,
  },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  iconBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  txInfo: {
    flex: 1,
  },
  txCategory: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.grayDark,
  },
  txSub: {
    fontSize: 12,
    color: Colors.grayMuted,
    marginTop: 2,
  },
  txRight: {
    alignItems: 'flex-end',
  },
  txAmount: {
    fontSize: 15,
    fontWeight: '800',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  iconBtn: {
    padding: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '90%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.navy,
    marginBottom: 14,
  },
  typeSwitch: {
    flexDirection: 'row',
    backgroundColor: Colors.grayLight,
    borderRadius: 10,
    padding: 4,
    marginBottom: 14,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  typeBtnText: {
    fontWeight: '700',
    color: Colors.grayDark,
  },
  typeBtnTextActive: {
    color: Colors.white,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.grayDark,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: Colors.grayDark,
    backgroundColor: Colors.white,
    marginBottom: 12,
  },
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.grayLight,
  },
  categoryChipText: {
    fontSize: 13,
    color: Colors.grayDark,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 8,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.grayLight,
  },
  cancelBtnText: {
    color: Colors.grayDark,
    fontWeight: '700',
  },
  saveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.navy,
  },
  saveBtnText: {
    color: Colors.white,
    fontWeight: '700',
  },
});
