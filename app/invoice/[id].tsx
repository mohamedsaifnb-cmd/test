import { StyleSheet, Text, View, ScrollView, Pressable, Platform, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState, useCallback } from "react";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { DataStore, Invoice } from "@/lib/storage";
import { useData } from "@/lib/data-context";

export default function InvoiceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { refreshInvoices } = useData();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const loadInvoice = useCallback(async () => {
    if (!id) return;
    const invoices = await DataStore.getInvoices();
    setInvoice(invoices.find(i => i.id === id) || null);
  }, [id]);

  useEffect(() => { loadInvoice(); }, [loadInvoice]);

  const handleStatusChange = async (status: Invoice['status']) => {
    if (!invoice) return;
    await DataStore.updateInvoice(invoice.id, { status });
    setInvoice(prev => prev ? { ...prev, status } : null);
    await refreshInvoices();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleDelete = () => {
    if (!invoice) return;
    Alert.alert('Delete Invoice', `Delete ${invoice.invoiceNumber}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          await DataStore.deleteInvoice(invoice.id);
          await refreshInvoices();
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          router.back();
        }
      },
    ]);
  };

  if (!invoice) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
        <View style={styles.loadingWrap}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </View>
    );
  }

  const statusConfig = {
    paid: { bg: Colors.successMuted, color: Colors.success, label: 'Paid', icon: 'checkmark-circle' as const },
    pending: { bg: Colors.warningMuted, color: Colors.warning, label: 'Pending', icon: 'time' as const },
    overdue: { bg: Colors.dangerMuted, color: Colors.danger, label: 'Overdue', icon: 'alert-circle' as const },
  };
  const sc = statusConfig[invoice.status];

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 16 + webTopInset, paddingBottom: insets.bottom + 20 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.7 }]}>
            <Ionicons name="chevron-back" size={24} color={Colors.text} />
          </Pressable>
          <Pressable onPress={handleDelete} style={({ pressed }) => pressed ? { opacity: 0.7 } : {}}>
            <Ionicons name="trash-outline" size={22} color={Colors.danger} />
          </Pressable>
        </View>

        <View style={styles.invoiceHeader}>
          <View style={[styles.statusBadgeLarge, { backgroundColor: sc.bg }]}>
            <Ionicons name={sc.icon} size={20} color={sc.color} />
            <Text style={[styles.statusText, { color: sc.color }]}>{sc.label}</Text>
          </View>
          <Text style={styles.invoiceNumber}>{invoice.invoiceNumber}</Text>
          <Text style={styles.invoiceTotal}>${invoice.total.toFixed(2)}</Text>
        </View>

        <View style={styles.detailCard}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Client</Text>
            <Text style={styles.detailValue}>{invoice.clientName}</Text>
          </View>
          <View style={styles.detailDivider} />
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Created</Text>
            <Text style={styles.detailValue}>{new Date(invoice.createdAt).toLocaleDateString()}</Text>
          </View>
          <View style={styles.detailDivider} />
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Due Date</Text>
            <Text style={[styles.detailValue, invoice.status === 'overdue' ? { color: Colors.danger } : {}]}>
              {new Date(invoice.dueDate).toLocaleDateString()}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Items</Text>
          <View style={styles.itemsCard}>
            {invoice.items.map((item, i) => (
              <React.Fragment key={item.itemId + i}>
                <View style={styles.itemRow}>
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.itemMeta}>{item.quantity} x ${item.price.toFixed(2)}</Text>
                  </View>
                  <Text style={styles.itemTotal}>${(item.quantity * item.price).toFixed(2)}</Text>
                </View>
                {i < invoice.items.length - 1 && <View style={styles.itemDivider} />}
              </React.Fragment>
            ))}
          </View>
        </View>

        <View style={styles.totalsCard}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Subtotal</Text>
            <Text style={styles.totalValue}>${invoice.subtotal.toFixed(2)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Tax</Text>
            <Text style={styles.totalValue}>${invoice.tax.toFixed(2)}</Text>
          </View>
          <View style={[styles.totalRow, styles.grandRow]}>
            <Text style={styles.grandLabel}>Total</Text>
            <Text style={styles.grandValue}>${invoice.total.toFixed(2)}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Mark As</Text>
          <View style={styles.statusButtons}>
            {invoice.status !== 'paid' && (
              <Pressable
                style={({ pressed }) => [styles.statusBtn, { backgroundColor: Colors.successMuted }, pressed && { opacity: 0.7 }]}
                onPress={() => handleStatusChange('paid')}
              >
                <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
                <Text style={[styles.statusBtnText, { color: Colors.success }]}>Paid</Text>
              </Pressable>
            )}
            {invoice.status !== 'pending' && (
              <Pressable
                style={({ pressed }) => [styles.statusBtn, { backgroundColor: Colors.warningMuted }, pressed && { opacity: 0.7 }]}
                onPress={() => handleStatusChange('pending')}
              >
                <Ionicons name="time" size={20} color={Colors.warning} />
                <Text style={[styles.statusBtnText, { color: Colors.warning }]}>Pending</Text>
              </Pressable>
            )}
            {invoice.status !== 'overdue' && (
              <Pressable
                style={({ pressed }) => [styles.statusBtn, { backgroundColor: Colors.dangerMuted }, pressed && { opacity: 0.7 }]}
                onPress={() => handleStatusChange('overdue')}
              >
                <Ionicons name="alert-circle" size={20} color={Colors.danger} />
                <Text style={[styles.statusBtnText, { color: Colors.danger }]}>Overdue</Text>
              </Pressable>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { paddingHorizontal: 20 },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { fontSize: 16, fontFamily: 'Inter_400Regular', color: Colors.textSecondary },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.borderLight },
  invoiceHeader: { alignItems: 'center', marginBottom: 24, gap: 8 },
  statusBadgeLarge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20 },
  statusText: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  invoiceNumber: { fontSize: 16, fontFamily: 'Inter_500Medium', color: Colors.textSecondary },
  invoiceTotal: { fontSize: 36, fontFamily: 'Inter_700Bold', color: Colors.text },
  detailCard: { backgroundColor: Colors.surface, borderRadius: 16, padding: 16, marginBottom: 24, borderWidth: 1, borderColor: Colors.borderLight },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  detailLabel: { fontSize: 14, fontFamily: 'Inter_400Regular', color: Colors.textSecondary },
  detailValue: { fontSize: 14, fontFamily: 'Inter_500Medium', color: Colors.text },
  detailDivider: { height: 1, backgroundColor: Colors.borderLight, marginVertical: 10 },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 18, fontFamily: 'Inter_600SemiBold', color: Colors.text, marginBottom: 10 },
  itemsCard: { backgroundColor: Colors.surface, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: Colors.borderLight },
  itemRow: { flexDirection: 'row', alignItems: 'center', padding: 14 },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 15, fontFamily: 'Inter_500Medium', color: Colors.text },
  itemMeta: { fontSize: 13, fontFamily: 'Inter_400Regular', color: Colors.textSecondary, marginTop: 2 },
  itemTotal: { fontSize: 15, fontFamily: 'Inter_600SemiBold', color: Colors.text },
  itemDivider: { height: 1, backgroundColor: Colors.borderLight, marginHorizontal: 14 },
  totalsCard: { backgroundColor: Colors.surface, borderRadius: 16, padding: 16, marginBottom: 24, gap: 8, borderWidth: 1, borderColor: Colors.borderLight },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  totalLabel: { fontSize: 14, fontFamily: 'Inter_400Regular', color: Colors.textSecondary },
  totalValue: { fontSize: 14, fontFamily: 'Inter_500Medium', color: Colors.text },
  grandRow: { borderTopWidth: 1, borderTopColor: Colors.borderLight, paddingTop: 10, marginTop: 4 },
  grandLabel: { fontSize: 16, fontFamily: 'Inter_600SemiBold', color: Colors.text },
  grandValue: { fontSize: 22, fontFamily: 'Inter_700Bold', color: Colors.primary },
  statusButtons: { flexDirection: 'row', gap: 10 },
  statusBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14, borderRadius: 14 },
  statusBtnText: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
});
