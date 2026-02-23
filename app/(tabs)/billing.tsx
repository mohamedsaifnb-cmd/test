import { StyleSheet, Text, View, FlatList, Pressable, Platform, RefreshControl, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useCallback, useState } from "react";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useData } from "@/lib/data-context";
import { DataStore, Invoice } from "@/lib/storage";

function StatusBadge({ status }: { status: Invoice['status'] }) {
  const config = {
    paid: { bg: Colors.successMuted, color: Colors.success, label: 'Paid' },
    pending: { bg: Colors.warningMuted, color: Colors.warning, label: 'Pending' },
    overdue: { bg: Colors.dangerMuted, color: Colors.danger, label: 'Overdue' },
  };
  const c = config[status];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.badgeText, { color: c.color }]}>{c.label}</Text>
    </View>
  );
}

function InvoiceRow({ invoice, onDelete }: { invoice: Invoice; onDelete: (id: string) => void }) {
  const handleLongPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert('Delete Invoice', `Delete ${invoice.invoiceNumber}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(invoice.id) },
    ]);
  };

  return (
    <Pressable
      style={({ pressed }) => [styles.invoiceRow, pressed && styles.pressed]}
      onPress={() => router.push({ pathname: '/invoice/[id]', params: { id: invoice.id } })}
      onLongPress={handleLongPress}
    >
      <View style={styles.invoiceTop}>
        <View>
          <Text style={styles.invoiceNumber}>{invoice.invoiceNumber}</Text>
          <Text style={styles.invoiceClient}>{invoice.clientName}</Text>
        </View>
        <View style={styles.invoiceAmountWrap}>
          <Text style={styles.invoiceAmount}>${invoice.total.toFixed(2)}</Text>
          <StatusBadge status={invoice.status} />
        </View>
      </View>
      <View style={styles.invoiceBottom}>
        <View style={styles.invoiceMeta}>
          <Ionicons name="calendar-outline" size={14} color={Colors.textTertiary} />
          <Text style={styles.invoiceDate}>Due: {new Date(invoice.dueDate).toLocaleDateString()}</Text>
        </View>
        <Text style={styles.invoiceItems}>{invoice.items.length} item{invoice.items.length !== 1 ? 's' : ''}</Text>
      </View>
    </Pressable>
  );
}

export default function BillingScreen() {
  const insets = useSafeAreaInsets();
  const { invoices, refreshInvoices } = useData();
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'pending' | 'paid' | 'overdue'>('all');
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const filtered = activeFilter === 'all' ? invoices : invoices.filter(i => i.status === activeFilter);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshInvoices();
    setRefreshing(false);
  }, [refreshInvoices]);

  const handleDelete = async (id: string) => {
    await DataStore.deleteInvoice(id);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    refreshInvoices();
  };

  const paidTotal = invoices.filter(i => i.status === 'paid').reduce((s, i) => s + i.total, 0);
  const pendingTotal = invoices.filter(i => i.status === 'pending').reduce((s, i) => s + i.total, 0);
  const overdueTotal = invoices.filter(i => i.status === 'overdue').reduce((s, i) => s + i.total, 0);

  const filters: { key: typeof activeFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'pending', label: 'Pending' },
    { key: 'paid', label: 'Paid' },
    { key: 'overdue', label: 'Overdue' },
  ];

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 16 + webTopInset }]}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Billing</Text>
          <Pressable
            style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/add-invoice');
            }}
          >
            <Ionicons name="add" size={24} color={Colors.white} />
          </Pressable>
        </View>

        {invoices.length > 0 && (
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryValue, { color: Colors.success }]}>${paidTotal.toFixed(0)}</Text>
              <Text style={styles.summaryLabel}>Collected</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryValue, { color: Colors.warning }]}>${pendingTotal.toFixed(0)}</Text>
              <Text style={styles.summaryLabel}>Pending</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryValue, { color: Colors.danger }]}>${overdueTotal.toFixed(0)}</Text>
              <Text style={styles.summaryLabel}>Overdue</Text>
            </View>
          </View>
        )}

        <View style={styles.filterRow}>
          {filters.map(f => (
            <Pressable
              key={f.key}
              style={[styles.filterBtn, activeFilter === f.key && styles.filterActive]}
              onPress={() => setActiveFilter(f.key)}
            >
              <Text style={[styles.filterText, activeFilter === f.key && styles.filterTextActive]}>{f.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <InvoiceRow invoice={item} onDelete={handleDelete} />}
        contentContainerStyle={[styles.list, { paddingBottom: 100 }]}
        scrollEnabled={!!filtered.length}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="document-text-outline" size={48} color={Colors.textTertiary} />
            <Text style={styles.emptyTitle}>{activeFilter !== 'all' ? `No ${activeFilter} invoices` : 'No invoices yet'}</Text>
            <Text style={styles.emptySubtitle}>Tap + to create your first invoice</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 20, paddingBottom: 12, backgroundColor: Colors.background },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 28, fontFamily: 'Inter_700Bold', color: Colors.text },
  addBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  summaryRow: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryValue: { fontSize: 20, fontFamily: 'Inter_700Bold', color: Colors.text },
  summaryLabel: { fontSize: 12, fontFamily: 'Inter_400Regular', color: Colors.textSecondary, marginTop: 2 },
  summaryDivider: { width: 1, backgroundColor: Colors.borderLight, marginVertical: 4 },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  filterActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterText: { fontSize: 13, fontFamily: 'Inter_500Medium', color: Colors.textSecondary },
  filterTextActive: { color: Colors.white },
  list: { paddingHorizontal: 20, paddingTop: 4 },
  invoiceRow: {
    backgroundColor: Colors.surface,
    padding: 16,
    borderRadius: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  invoiceTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  invoiceNumber: { fontSize: 16, fontFamily: 'Inter_600SemiBold', color: Colors.text },
  invoiceClient: { fontSize: 13, fontFamily: 'Inter_400Regular', color: Colors.textSecondary, marginTop: 2 },
  invoiceAmountWrap: { alignItems: 'flex-end', gap: 4 },
  invoiceAmount: { fontSize: 18, fontFamily: 'Inter_700Bold', color: Colors.text },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontSize: 11, fontFamily: 'Inter_600SemiBold' },
  invoiceBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  invoiceMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  invoiceDate: { fontSize: 13, fontFamily: 'Inter_400Regular', color: Colors.textTertiary },
  invoiceItems: { fontSize: 13, fontFamily: 'Inter_400Regular', color: Colors.textTertiary },
  separator: { height: 8 },
  pressed: { opacity: 0.7, transform: [{ scale: 0.98 }] },
  empty: { alignItems: 'center', paddingVertical: 80, gap: 8 },
  emptyTitle: { fontSize: 18, fontFamily: 'Inter_600SemiBold', color: Colors.text },
  emptySubtitle: { fontSize: 14, fontFamily: 'Inter_400Regular', color: Colors.textSecondary },
});
