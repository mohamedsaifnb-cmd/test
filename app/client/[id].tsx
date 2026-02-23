import { StyleSheet, Text, View, ScrollView, Pressable, Platform, Alert, RefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState, useCallback } from "react";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { DataStore, Client, Purchase, Invoice } from "@/lib/storage";
import { useData } from "@/lib/data-context";

export default function ClientDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { refreshClients } = useData();
  const [client, setClient] = useState<Client | null>(null);
  const [clientPurchases, setClientPurchases] = useState<Purchase[]>([]);
  const [clientInvoices, setClientInvoices] = useState<Invoice[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const loadData = useCallback(async () => {
    if (!id) return;
    const [c, p, i] = await Promise.all([
      DataStore.getClient(id),
      DataStore.getPurchasesByClient(id),
      DataStore.getInvoicesByClient(id),
    ]);
    setClient(c || null);
    setClientPurchases(p);
    setClientInvoices(i);
  }, [id]);

  useEffect(() => { loadData(); }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const handleDelete = () => {
    if (!client) return;
    Alert.alert('Delete Client', `Permanently delete ${client.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          await DataStore.deleteClient(client.id);
          await refreshClients();
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          router.back();
        }
      },
    ]);
  };

  if (!client) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
        <View style={styles.loadingWrap}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </View>
    );
  }

  const initials = client.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  const totalSpent = clientPurchases.filter(p => p.status === 'completed').reduce((s, p) => s + p.total, 0);
  const pendingInvoices = clientInvoices.filter(i => i.status === 'pending' || i.status === 'overdue');

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 16 + webTopInset, paddingBottom: insets.bottom + 20 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.7 }]}>
            <Ionicons name="chevron-back" size={24} color={Colors.text} />
          </Pressable>
          <Pressable onPress={handleDelete} style={({ pressed }) => pressed ? { opacity: 0.7 } : {}}>
            <Ionicons name="trash-outline" size={22} color={Colors.danger} />
          </Pressable>
        </View>

        <View style={styles.profileSection}>
          <View style={styles.bigAvatar}>
            <Text style={styles.bigAvatarText}>{initials}</Text>
          </View>
          <Text style={styles.clientName}>{client.name}</Text>
          {client.company ? <Text style={styles.clientCompany}>{client.company}</Text> : null}
        </View>

        <View style={styles.contactRow}>
          {client.email ? (
            <View style={styles.contactItem}>
              <Ionicons name="mail-outline" size={16} color={Colors.textSecondary} />
              <Text style={styles.contactText} numberOfLines={1}>{client.email}</Text>
            </View>
          ) : null}
          {client.phone ? (
            <View style={styles.contactItem}>
              <Ionicons name="call-outline" size={16} color={Colors.textSecondary} />
              <Text style={styles.contactText}>{client.phone}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>${totalSpent.toFixed(0)}</Text>
            <Text style={styles.statLabel}>Total Spent</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{clientPurchases.length}</Text>
            <Text style={styles.statLabel}>Purchases</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, pendingInvoices.length > 0 ? { color: Colors.warning } : {}]}>{pendingInvoices.length}</Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>
        </View>

        <View style={styles.actionsRow}>
          <Pressable
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
            onPress={() => router.push({ pathname: '/add-purchase', params: { clientId: client.id, clientName: client.name } })}
          >
            <Ionicons name="cart" size={20} color={Colors.primary} />
            <Text style={styles.actionText}>New Purchase</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
            onPress={() => router.push({ pathname: '/add-invoice', params: { clientId: client.id, clientName: client.name } })}
          >
            <Ionicons name="document-text" size={20} color={Colors.primary} />
            <Text style={styles.actionText}>New Invoice</Text>
          </Pressable>
        </View>

        {client.notes ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Notes</Text>
            <View style={styles.notesCard}>
              <Text style={styles.notesText}>{client.notes}</Text>
            </View>
          </View>
        ) : null}

        {clientPurchases.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Purchase History</Text>
            <View style={styles.listCard}>
              {clientPurchases.map((p, i) => (
                <React.Fragment key={p.id}>
                  <View style={styles.listItem}>
                    <View style={[styles.listIcon, { backgroundColor: p.status === 'completed' ? Colors.successMuted : Colors.warningMuted }]}>
                      <Ionicons name="cart" size={16} color={p.status === 'completed' ? Colors.success : Colors.warning} />
                    </View>
                    <View style={styles.listInfo}>
                      <Text style={styles.listTitle}>{p.items.map(i => i.name).join(', ')}</Text>
                      <Text style={styles.listSub}>{new Date(p.date).toLocaleDateString()}</Text>
                    </View>
                    <Text style={[styles.listAmount, { color: p.status === 'completed' ? Colors.success : Colors.warning }]}>${p.total.toFixed(2)}</Text>
                  </View>
                  {i < clientPurchases.length - 1 && <View style={styles.divider} />}
                </React.Fragment>
              ))}
            </View>
          </View>
        )}

        {clientInvoices.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Invoices</Text>
            <View style={styles.listCard}>
              {clientInvoices.map((inv, i) => (
                <React.Fragment key={inv.id}>
                  <Pressable style={styles.listItem} onPress={() => router.push({ pathname: '/invoice/[id]', params: { id: inv.id } })}>
                    <View style={[styles.listIcon, {
                      backgroundColor: inv.status === 'paid' ? Colors.successMuted : inv.status === 'overdue' ? Colors.dangerMuted : Colors.warningMuted
                    }]}>
                      <Ionicons name="document-text" size={16} color={inv.status === 'paid' ? Colors.success : inv.status === 'overdue' ? Colors.danger : Colors.warning} />
                    </View>
                    <View style={styles.listInfo}>
                      <Text style={styles.listTitle}>{inv.invoiceNumber}</Text>
                      <Text style={styles.listSub}>Due: {new Date(inv.dueDate).toLocaleDateString()}</Text>
                    </View>
                    <Text style={[styles.listAmount, {
                      color: inv.status === 'paid' ? Colors.success : inv.status === 'overdue' ? Colors.danger : Colors.warning
                    }]}>${inv.total.toFixed(2)}</Text>
                  </Pressable>
                  {i < clientInvoices.length - 1 && <View style={styles.divider} />}
                </React.Fragment>
              ))}
            </View>
          </View>
        )}

        <Text style={styles.memberSince}>Client since {new Date(client.createdAt).toLocaleDateString()}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { paddingHorizontal: 20 },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { fontSize: 16, fontFamily: 'Inter_400Regular', color: Colors.textSecondary },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.borderLight },
  profileSection: { alignItems: 'center', marginBottom: 16 },
  bigAvatar: { width: 72, height: 72, borderRadius: 22, backgroundColor: Colors.primaryMuted, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  bigAvatarText: { fontSize: 26, fontFamily: 'Inter_700Bold', color: Colors.primary },
  clientName: { fontSize: 24, fontFamily: 'Inter_700Bold', color: Colors.text },
  clientCompany: { fontSize: 15, fontFamily: 'Inter_400Regular', color: Colors.textSecondary, marginTop: 2 },
  contactRow: { gap: 8, marginBottom: 20 },
  contactItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  contactText: { fontSize: 14, fontFamily: 'Inter_400Regular', color: Colors.textSecondary },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  statBox: { flex: 1, alignItems: 'center' },
  statVal: { fontSize: 22, fontFamily: 'Inter_700Bold', color: Colors.text },
  statLabel: { fontSize: 12, fontFamily: 'Inter_400Regular', color: Colors.textSecondary, marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  actionBtn: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  actionText: { fontSize: 13, fontFamily: 'Inter_500Medium', color: Colors.text },
  pressed: { opacity: 0.7, transform: [{ scale: 0.97 }] },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 18, fontFamily: 'Inter_600SemiBold', color: Colors.text, marginBottom: 10 },
  notesCard: { backgroundColor: Colors.surface, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: Colors.borderLight },
  notesText: { fontSize: 15, fontFamily: 'Inter_400Regular', color: Colors.text, lineHeight: 22 },
  listCard: { backgroundColor: Colors.surface, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: Colors.borderLight },
  listItem: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  listIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  listInfo: { flex: 1 },
  listTitle: { fontSize: 15, fontFamily: 'Inter_500Medium', color: Colors.text },
  listSub: { fontSize: 12, fontFamily: 'Inter_400Regular', color: Colors.textSecondary, marginTop: 1 },
  listAmount: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },
  divider: { height: 1, backgroundColor: Colors.borderLight, marginHorizontal: 14 },
  memberSince: { fontSize: 12, fontFamily: 'Inter_400Regular', color: Colors.textTertiary, textAlign: 'center', paddingVertical: 16 },
});
