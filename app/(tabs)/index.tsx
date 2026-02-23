import { StyleSheet, Text, View, ScrollView, Pressable, Platform, RefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useCallback, useState } from "react";
import Colors from "@/constants/colors";
import { useData } from "@/lib/data-context";

function StatCard({ icon, iconColor, bgColor, label, value }: { icon: keyof typeof Ionicons.glyphMap; iconColor: string; bgColor: string; label: string; value: string }) {
  return (
    <View style={[styles.statCard]}>
      <View style={[styles.statIconWrap, { backgroundColor: bgColor }]}>
        <Ionicons name={icon} size={20} color={iconColor} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function RecentItem({ icon, iconColor, title, subtitle, rightText, rightColor }: { icon: keyof typeof Ionicons.glyphMap; iconColor: string; title: string; subtitle: string; rightText: string; rightColor?: string }) {
  return (
    <View style={styles.recentItem}>
      <View style={[styles.recentIcon, { backgroundColor: iconColor + '18' }]}>
        <Ionicons name={icon} size={18} color={iconColor} />
      </View>
      <View style={styles.recentInfo}>
        <Text style={styles.recentTitle} numberOfLines={1}>{title}</Text>
        <Text style={styles.recentSubtitle} numberOfLines={1}>{subtitle}</Text>
      </View>
      <Text style={[styles.recentRight, rightColor ? { color: rightColor } : {}]}>{rightText}</Text>
    </View>
  );
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const { clients, inventory, purchases, invoices, isLoading, refreshAll } = useData();
  const [refreshing, setRefreshing] = useState(false);
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshAll();
    setRefreshing(false);
  }, [refreshAll]);

  const totalRevenue = purchases
    .filter(p => p.status === 'completed')
    .reduce((sum, p) => sum + p.total, 0);

  const pendingInvoices = invoices.filter(i => i.status === 'pending' || i.status === 'overdue');
  const pendingTotal = pendingInvoices.reduce((sum, i) => sum + i.total, 0);

  const lowStockItems = inventory.filter(i => i.quantity <= 5);

  const formatCurrency = (val: number) => {
    if (val >= 1000) return `$${(val / 1000).toFixed(1)}k`;
    return `$${val.toFixed(0)}`;
  };

  const recentPurchases = purchases.slice(0, 5);
  const recentInvoices = invoices.slice(0, 5);

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 16 + webTopInset, paddingBottom: 100 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        <View style={styles.header}>
          <Text style={styles.greeting}>Business Overview</Text>
          <Text style={styles.date}>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</Text>
        </View>

        <View style={styles.statsGrid}>
          <StatCard icon="people" iconColor={Colors.primary} bgColor={Colors.primaryMuted} label="Clients" value={clients.length.toString()} />
          <StatCard icon="cash" iconColor={Colors.success} bgColor={Colors.successMuted} label="Revenue" value={formatCurrency(totalRevenue)} />
          <StatCard icon="time" iconColor={Colors.warning} bgColor={Colors.warningMuted} label="Pending" value={formatCurrency(pendingTotal)} />
          <StatCard icon="alert-circle" iconColor={Colors.danger} bgColor={Colors.dangerMuted} label="Low Stock" value={lowStockItems.length.toString()} />
        </View>

        <View style={styles.quickActions}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionsRow}>
            <Pressable style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]} onPress={() => router.push('/add-client')}>
              <Ionicons name="person-add" size={20} color={Colors.primary} />
              <Text style={styles.actionText}>Add Client</Text>
            </Pressable>
            <Pressable style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]} onPress={() => router.push('/add-inventory')}>
              <Ionicons name="cube" size={20} color={Colors.primary} />
              <Text style={styles.actionText}>Add Item</Text>
            </Pressable>
            <Pressable style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]} onPress={() => router.push('/add-invoice')}>
              <Ionicons name="document-text" size={20} color={Colors.primary} />
              <Text style={styles.actionText}>Invoice</Text>
            </Pressable>
          </View>
        </View>

        {recentPurchases.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent Purchases</Text>
            <View style={styles.sectionCard}>
              {recentPurchases.map((p, i) => (
                <React.Fragment key={p.id}>
                  <RecentItem
                    icon="cart"
                    iconColor={Colors.primary}
                    title={p.clientName}
                    subtitle={new Date(p.date).toLocaleDateString()}
                    rightText={`$${p.total.toFixed(2)}`}
                    rightColor={p.status === 'completed' ? Colors.success : Colors.warning}
                  />
                  {i < recentPurchases.length - 1 && <View style={styles.divider} />}
                </React.Fragment>
              ))}
            </View>
          </View>
        )}

        {recentInvoices.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent Invoices</Text>
            <View style={styles.sectionCard}>
              {recentInvoices.map((inv, i) => (
                <React.Fragment key={inv.id}>
                  <Pressable onPress={() => router.push({ pathname: '/invoice/[id]', params: { id: inv.id } })}>
                    <RecentItem
                      icon="document-text"
                      iconColor={inv.status === 'paid' ? Colors.success : inv.status === 'overdue' ? Colors.danger : Colors.warning}
                      title={`${inv.invoiceNumber} - ${inv.clientName}`}
                      subtitle={`Due: ${new Date(inv.dueDate).toLocaleDateString()}`}
                      rightText={`$${inv.total.toFixed(2)}`}
                      rightColor={inv.status === 'paid' ? Colors.success : inv.status === 'overdue' ? Colors.danger : Colors.warning}
                    />
                  </Pressable>
                  {i < recentInvoices.length - 1 && <View style={styles.divider} />}
                </React.Fragment>
              ))}
            </View>
          </View>
        )}

        {lowStockItems.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Low Stock Alerts</Text>
            <View style={styles.sectionCard}>
              {lowStockItems.map((item, i) => (
                <React.Fragment key={item.id}>
                  <RecentItem
                    icon="warning"
                    iconColor={Colors.danger}
                    title={item.name}
                    subtitle={item.category || 'Uncategorized'}
                    rightText={`${item.quantity} left`}
                    rightColor={Colors.danger}
                  />
                  {i < lowStockItems.length - 1 && <View style={styles.divider} />}
                </React.Fragment>
              ))}
            </View>
          </View>
        )}

        {clients.length === 0 && inventory.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="briefcase-outline" size={48} color={Colors.textTertiary} />
            <Text style={styles.emptyTitle}>Welcome to BizManager</Text>
            <Text style={styles.emptySubtitle}>Start by adding clients and inventory items to get your business rolling</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20 },
  header: { marginBottom: 24 },
  greeting: { fontSize: 28, fontFamily: 'Inter_700Bold', color: Colors.text },
  date: { fontSize: 14, fontFamily: 'Inter_400Regular', color: Colors.textSecondary, marginTop: 4 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  statIconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  statValue: { fontSize: 24, fontFamily: 'Inter_700Bold', color: Colors.text },
  statLabel: { fontSize: 13, fontFamily: 'Inter_400Regular', color: Colors.textSecondary, marginTop: 2 },
  quickActions: { marginBottom: 24 },
  sectionTitle: { fontSize: 18, fontFamily: 'Inter_600SemiBold', color: Colors.text, marginBottom: 12 },
  actionsRow: { flexDirection: 'row', gap: 12 },
  actionBtn: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  actionText: { fontSize: 13, fontFamily: 'Inter_500Medium', color: Colors.text },
  pressed: { opacity: 0.7, transform: [{ scale: 0.97 }] },
  section: { marginBottom: 24 },
  sectionCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  recentItem: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  recentIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  recentInfo: { flex: 1 },
  recentTitle: { fontSize: 15, fontFamily: 'Inter_500Medium', color: Colors.text },
  recentSubtitle: { fontSize: 13, fontFamily: 'Inter_400Regular', color: Colors.textSecondary, marginTop: 1 },
  recentRight: { fontSize: 15, fontFamily: 'Inter_600SemiBold', color: Colors.text },
  divider: { height: 1, backgroundColor: Colors.borderLight, marginHorizontal: 14 },
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 12 },
  emptyTitle: { fontSize: 20, fontFamily: 'Inter_600SemiBold', color: Colors.text },
  emptySubtitle: { fontSize: 14, fontFamily: 'Inter_400Regular', color: Colors.textSecondary, textAlign: 'center', paddingHorizontal: 40 },
});
