import { StyleSheet, Text, View, TextInput, Pressable, ScrollView, Alert } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { DataStore, PurchaseLineItem } from "@/lib/storage";
import { useData } from "@/lib/data-context";

export default function AddPurchaseScreen() {
  const { clientId, clientName } = useLocalSearchParams<{ clientId: string; clientName: string }>();
  const { inventory, refreshPurchases, refreshInventory } = useData();
  const [selectedItems, setSelectedItems] = useState<(PurchaseLineItem & { maxQty: number })[]>([]);
  const [saving, setSaving] = useState(false);

  const total = selectedItems.reduce((s, i) => s + i.price * i.quantity, 0);

  const addItem = (itemId: string) => {
    const inv = inventory.find(i => i.id === itemId);
    if (!inv) return;
    const existing = selectedItems.find(i => i.itemId === itemId);
    if (existing) {
      if (existing.quantity >= inv.quantity) {
        Alert.alert('Stock Limit', `Only ${inv.quantity} available`);
        return;
      }
      setSelectedItems(prev => prev.map(i => i.itemId === itemId ? { ...i, quantity: i.quantity + 1 } : i));
    } else {
      setSelectedItems(prev => [...prev, { itemId: inv.id, name: inv.name, quantity: 1, price: inv.price, maxQty: inv.quantity }]);
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const removeItem = (itemId: string) => {
    setSelectedItems(prev => {
      const item = prev.find(i => i.itemId === itemId);
      if (item && item.quantity > 1) {
        return prev.map(i => i.itemId === itemId ? { ...i, quantity: i.quantity - 1 } : i);
      }
      return prev.filter(i => i.itemId !== itemId);
    });
  };

  const handleSave = async () => {
    if (selectedItems.length === 0) {
      Alert.alert('Required', 'Add at least one item');
      return;
    }
    setSaving(true);
    await DataStore.savePurchase({
      clientId: clientId || '',
      clientName: clientName || 'Walk-in',
      items: selectedItems.map(({ itemId, name, quantity, price }) => ({ itemId, name, quantity, price })),
      total,
      date: new Date().toISOString(),
      status: 'completed',
    });
    for (const si of selectedItems) {
      const inv = inventory.find(i => i.id === si.itemId);
      if (inv) {
        await DataStore.updateInventoryItem(inv.id, { quantity: Math.max(0, inv.quantity - si.quantity) });
      }
    }
    await Promise.all([refreshPurchases(), refreshInventory()]);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Ionicons name="close" size={24} color={Colors.textSecondary} />
        </Pressable>
        <Text style={styles.title}>New Purchase</Text>
        <Pressable
          style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.7 }, (selectedItems.length === 0 || saving) && { opacity: 0.5 }]}
          onPress={handleSave}
          disabled={selectedItems.length === 0 || saving}
        >
          <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save'}</Text>
        </Pressable>
      </View>

      <ScrollView style={styles.form} contentContainerStyle={styles.formContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {clientName && (
          <View style={styles.clientBanner}>
            <Ionicons name="person" size={18} color={Colors.primary} />
            <Text style={styles.clientBannerText}>{clientName}</Text>
          </View>
        )}

        {selectedItems.length > 0 && (
          <View style={styles.cartSection}>
            <Text style={styles.sectionLabel}>Selected Items</Text>
            {selectedItems.map(item => (
              <View key={item.itemId} style={styles.cartItem}>
                <View style={styles.cartInfo}>
                  <Text style={styles.cartName}>{item.name}</Text>
                  <Text style={styles.cartPrice}>${item.price.toFixed(2)} each</Text>
                </View>
                <View style={styles.qtyControls}>
                  <Pressable style={styles.qtyBtn} onPress={() => removeItem(item.itemId)}>
                    <Ionicons name="remove" size={18} color={Colors.danger} />
                  </Pressable>
                  <Text style={styles.qtyText}>{item.quantity}</Text>
                  <Pressable style={styles.qtyBtn} onPress={() => addItem(item.itemId)}>
                    <Ionicons name="add" size={18} color={Colors.primary} />
                  </Pressable>
                </View>
                <Text style={styles.cartTotal}>${(item.price * item.quantity).toFixed(2)}</Text>
              </View>
            ))}
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>${total.toFixed(2)}</Text>
            </View>
          </View>
        )}

        <Text style={styles.sectionLabel}>Available Items</Text>
        {inventory.length === 0 ? (
          <View style={styles.emptyInv}>
            <Ionicons name="cube-outline" size={32} color={Colors.textTertiary} />
            <Text style={styles.emptyText}>No inventory items. Add items first.</Text>
          </View>
        ) : (
          inventory.filter(i => i.quantity > 0).map(item => {
            const selected = selectedItems.find(s => s.itemId === item.id);
            return (
              <Pressable key={item.id} style={({ pressed }) => [styles.invItem, pressed && { opacity: 0.7 }]} onPress={() => addItem(item.id)}>
                <View style={styles.invIcon}>
                  <Ionicons name="cube" size={18} color={Colors.primary} />
                </View>
                <View style={styles.invInfo}>
                  <Text style={styles.invName}>{item.name}</Text>
                  <Text style={styles.invDetail}>${item.price.toFixed(2)} · {item.quantity} in stock</Text>
                </View>
                {selected ? (
                  <View style={styles.selectedBadge}>
                    <Text style={styles.selectedText}>{selected.quantity}x</Text>
                  </View>
                ) : (
                  <Ionicons name="add-circle" size={24} color={Colors.primary} />
                )}
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  title: { fontSize: 18, fontFamily: 'Inter_600SemiBold', color: Colors.text },
  saveBtn: { backgroundColor: Colors.primary, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 },
  saveBtnText: { fontSize: 15, fontFamily: 'Inter_600SemiBold', color: Colors.white },
  form: { flex: 1 },
  formContent: { padding: 20, gap: 16, paddingBottom: 40 },
  clientBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: Colors.primaryMuted, padding: 12, borderRadius: 12 },
  clientBannerText: { fontSize: 15, fontFamily: 'Inter_500Medium', color: Colors.primary },
  sectionLabel: { fontSize: 16, fontFamily: 'Inter_600SemiBold', color: Colors.text },
  cartSection: { backgroundColor: Colors.surface, borderRadius: 14, padding: 14, gap: 10, borderWidth: 1, borderColor: Colors.borderLight },
  cartItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cartInfo: { flex: 1 },
  cartName: { fontSize: 15, fontFamily: 'Inter_500Medium', color: Colors.text },
  cartPrice: { fontSize: 12, fontFamily: 'Inter_400Regular', color: Colors.textSecondary },
  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyBtn: { width: 30, height: 30, borderRadius: 8, backgroundColor: Colors.surfaceSecondary, alignItems: 'center', justifyContent: 'center' },
  qtyText: { fontSize: 16, fontFamily: 'Inter_600SemiBold', color: Colors.text, minWidth: 20, textAlign: 'center' },
  cartTotal: { fontSize: 15, fontFamily: 'Inter_600SemiBold', color: Colors.text, minWidth: 60, textAlign: 'right' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 10, borderTopWidth: 1, borderTopColor: Colors.borderLight },
  totalLabel: { fontSize: 16, fontFamily: 'Inter_600SemiBold', color: Colors.text },
  totalValue: { fontSize: 18, fontFamily: 'Inter_700Bold', color: Colors.primary },
  invItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, padding: 14, borderRadius: 12, gap: 12, borderWidth: 1, borderColor: Colors.borderLight },
  invIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: Colors.primaryMuted, alignItems: 'center', justifyContent: 'center' },
  invInfo: { flex: 1 },
  invName: { fontSize: 15, fontFamily: 'Inter_500Medium', color: Colors.text },
  invDetail: { fontSize: 13, fontFamily: 'Inter_400Regular', color: Colors.textSecondary },
  selectedBadge: { backgroundColor: Colors.primaryMuted, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  selectedText: { fontSize: 14, fontFamily: 'Inter_600SemiBold', color: Colors.primary },
  emptyInv: { alignItems: 'center', paddingVertical: 30, gap: 8 },
  emptyText: { fontSize: 14, fontFamily: 'Inter_400Regular', color: Colors.textSecondary },
});
