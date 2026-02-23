import { StyleSheet, Text, View, FlatList, Pressable, Platform, RefreshControl, Alert, TextInput } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useCallback, useState, useMemo } from "react";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useData } from "@/lib/data-context";
import { DataStore, InventoryItem } from "@/lib/storage";

function InventoryRow({ item, onDelete }: { item: InventoryItem; onDelete: (id: string) => void }) {
  const isLow = item.quantity <= 5;

  const handleLongPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert('Delete Item', `Are you sure you want to delete ${item.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(item.id) },
    ]);
  };

  return (
    <Pressable
      style={({ pressed }) => [styles.itemRow, pressed && styles.pressed]}
      onLongPress={handleLongPress}
    >
      <View style={[styles.itemIcon, { backgroundColor: isLow ? Colors.dangerMuted : Colors.primaryMuted }]}>
        <Ionicons name="cube" size={20} color={isLow ? Colors.danger : Colors.primary} />
      </View>
      <View style={styles.itemInfo}>
        <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
        <Text style={styles.itemDetail} numberOfLines={1}>
          {item.category ? `${item.category} · ` : ''}{item.sku ? `SKU: ${item.sku}` : 'No SKU'}
        </Text>
      </View>
      <View style={styles.itemRight}>
        <Text style={styles.itemPrice}>${item.price.toFixed(2)}</Text>
        <View style={[styles.stockBadge, { backgroundColor: isLow ? Colors.dangerMuted : Colors.successMuted }]}>
          <Text style={[styles.stockText, { color: isLow ? Colors.danger : Colors.success }]}>
            {item.quantity} in stock
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

export default function InventoryScreen() {
  const insets = useSafeAreaInsets();
  const { inventory, refreshInventory } = useData();
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const filtered = useMemo(() => {
    if (!search.trim()) return inventory;
    const q = search.toLowerCase();
    return inventory.filter(i =>
      i.name.toLowerCase().includes(q) ||
      i.category.toLowerCase().includes(q) ||
      i.sku.toLowerCase().includes(q)
    );
  }, [inventory, search]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshInventory();
    setRefreshing(false);
  }, [refreshInventory]);

  const handleDelete = async (id: string) => {
    await DataStore.deleteInventoryItem(id);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    refreshInventory();
  };

  const totalValue = inventory.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 16 + webTopInset }]}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Inventory</Text>
          <Pressable
            style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/add-inventory');
            }}
          >
            <Ionicons name="add" size={24} color={Colors.white} />
          </Pressable>
        </View>

        {inventory.length > 0 && (
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>{inventory.length}</Text>
              <Text style={styles.summaryLabel}>Items</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>${totalValue.toFixed(0)}</Text>
              <Text style={styles.summaryLabel}>Total Value</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryValue, inventory.filter(i => i.quantity <= 5).length > 0 ? { color: Colors.danger } : {}]}>
                {inventory.filter(i => i.quantity <= 5).length}
              </Text>
              <Text style={styles.summaryLabel}>Low Stock</Text>
            </View>
          </View>
        )}

        <View style={styles.searchWrap}>
          <Ionicons name="search" size={18} color={Colors.textTertiary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search inventory..."
            placeholderTextColor={Colors.textTertiary}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={18} color={Colors.textTertiary} />
            </Pressable>
          )}
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <InventoryRow item={item} onDelete={handleDelete} />}
        contentContainerStyle={[styles.list, { paddingBottom: 100 }]}
        scrollEnabled={!!filtered.length}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="cube-outline" size={48} color={Colors.textTertiary} />
            <Text style={styles.emptyTitle}>{search ? 'No results' : 'No inventory items'}</Text>
            <Text style={styles.emptySubtitle}>{search ? 'Try a different search' : 'Tap + to add your first item'}</Text>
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
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  searchInput: { flex: 1, fontSize: 15, fontFamily: 'Inter_400Regular', color: Colors.text },
  list: { paddingHorizontal: 20 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    padding: 14,
    borderRadius: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  itemIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 16, fontFamily: 'Inter_600SemiBold', color: Colors.text },
  itemDetail: { fontSize: 13, fontFamily: 'Inter_400Regular', color: Colors.textSecondary, marginTop: 2 },
  itemRight: { alignItems: 'flex-end', gap: 4 },
  itemPrice: { fontSize: 16, fontFamily: 'Inter_600SemiBold', color: Colors.text },
  stockBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  stockText: { fontSize: 11, fontFamily: 'Inter_500Medium' },
  separator: { height: 8 },
  pressed: { opacity: 0.7, transform: [{ scale: 0.98 }] },
  empty: { alignItems: 'center', paddingVertical: 80, gap: 8 },
  emptyTitle: { fontSize: 18, fontFamily: 'Inter_600SemiBold', color: Colors.text },
  emptySubtitle: { fontSize: 14, fontFamily: 'Inter_400Regular', color: Colors.textSecondary },
});
