import { StyleSheet, Text, View, TextInput, Pressable, ScrollView, Alert } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { DataStore, PurchaseLineItem } from "@/lib/storage";
import { useData } from "@/lib/data-context";

export default function AddInvoiceScreen() {
  const params = useLocalSearchParams<{ clientId?: string; clientName?: string }>();
  const { clients, inventory, refreshInvoices } = useData();
  const [selectedClientId, setSelectedClientId] = useState(params.clientId || '');
  const [selectedClientName, setSelectedClientName] = useState(params.clientName || '');
  const [selectedItems, setSelectedItems] = useState<PurchaseLineItem[]>([]);
  const [taxRate, setTaxRate] = useState('0');
  const [dueInDays, setDueInDays] = useState('30');
  const [saving, setSaving] = useState(false);
  const [showClientPicker, setShowClientPicker] = useState(!params.clientId);

  const subtotal = selectedItems.reduce((s, i) => s + i.price * i.quantity, 0);
  const tax = subtotal * (parseFloat(taxRate) || 0) / 100;
  const total = subtotal + tax;

  const addItem = (itemId: string) => {
    const inv = inventory.find(i => i.id === itemId);
    if (!inv) return;
    const existing = selectedItems.find(i => i.itemId === itemId);
    if (existing) {
      setSelectedItems(prev => prev.map(i => i.itemId === itemId ? { ...i, quantity: i.quantity + 1 } : i));
    } else {
      setSelectedItems(prev => [...prev, { itemId: inv.id, name: inv.name, quantity: 1, price: inv.price }]);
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
    if (!selectedClientId) {
      Alert.alert('Required', 'Please select a client');
      return;
    }
    if (selectedItems.length === 0) {
      Alert.alert('Required', 'Add at least one item');
      return;
    }
    setSaving(true);
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + (parseInt(dueInDays) || 30));
    await DataStore.saveInvoice({
      clientId: selectedClientId,
      clientName: selectedClientName,
      items: selectedItems,
      subtotal,
      tax,
      total,
      status: 'pending',
      dueDate: dueDate.toISOString(),
    });
    await refreshInvoices();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Ionicons name="close" size={24} color={Colors.textSecondary} />
        </Pressable>
        <Text style={styles.title}>New Invoice</Text>
        <Pressable
          style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.7 }, (!selectedClientId || selectedItems.length === 0 || saving) && { opacity: 0.5 }]}
          onPress={handleSave}
          disabled={!selectedClientId || selectedItems.length === 0 || saving}
        >
          <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Create'}</Text>
        </Pressable>
      </View>

      <ScrollView style={styles.form} contentContainerStyle={styles.formContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Text style={styles.sectionLabel}>Client</Text>
        {selectedClientId && !showClientPicker ? (
          <Pressable style={styles.clientSelected} onPress={() => setShowClientPicker(true)}>
            <View style={styles.clientAvatar}>
              <Text style={styles.clientAvatarText}>{selectedClientName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}</Text>
            </View>
            <Text style={styles.clientSelectedName}>{selectedClientName}</Text>
            <Ionicons name="chevron-down" size={18} color={Colors.textTertiary} />
          </Pressable>
        ) : (
          <View style={styles.clientList}>
            {clients.length === 0 ? (
              <Text style={styles.noClients}>No clients. Add a client first.</Text>
            ) : (
              clients.map(c => (
                <Pressable
                  key={c.id}
                  style={({ pressed }) => [styles.clientOption, pressed && { opacity: 0.7 }]}
                  onPress={() => {
                    setSelectedClientId(c.id);
                    setSelectedClientName(c.name);
                    setShowClientPicker(false);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                >
                  <View style={styles.clientAvatar}>
                    <Text style={styles.clientAvatarText}>{c.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}</Text>
                  </View>
                  <Text style={styles.clientOptionName}>{c.name}</Text>
                </Pressable>
              ))
            )}
          </View>
        )}

        {selectedItems.length > 0 && (
          <View style={styles.cartSection}>
            <Text style={styles.sectionLabel}>Invoice Items</Text>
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
          </View>
        )}

        <Text style={styles.sectionLabel}>Add Items</Text>
        {inventory.length === 0 ? (
          <View style={styles.emptyInv}>
            <Text style={styles.emptyText}>No inventory items available</Text>
          </View>
        ) : (
          inventory.map(item => {
            const selected = selectedItems.find(s => s.itemId === item.id);
            return (
              <Pressable key={item.id} style={({ pressed }) => [styles.invItem, pressed && { opacity: 0.7 }]} onPress={() => addItem(item.id)}>
                <View style={styles.invIcon}>
                  <Ionicons name="cube" size={18} color={Colors.primary} />
                </View>
                <View style={styles.invInfo}>
                  <Text style={styles.invName}>{item.name}</Text>
                  <Text style={styles.invDetail}>${item.price.toFixed(2)}</Text>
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

        <View style={styles.row}>
          <View style={[styles.fieldGroup, { flex: 1 }]}>
            <Text style={styles.label}>Tax Rate (%)</Text>
            <TextInput style={styles.input} value={taxRate} onChangeText={setTaxRate} placeholder="0" placeholderTextColor={Colors.textTertiary} keyboardType="decimal-pad" />
          </View>
          <View style={[styles.fieldGroup, { flex: 1 }]}>
            <Text style={styles.label}>Due In (days)</Text>
            <TextInput style={styles.input} value={dueInDays} onChangeText={setDueInDays} placeholder="30" placeholderTextColor={Colors.textTertiary} keyboardType="number-pad" />
          </View>
        </View>

        <View style={styles.totalSection}>
          <View style={styles.totalRow}>
            <Text style={styles.totalRowLabel}>Subtotal</Text>
            <Text style={styles.totalRowValue}>${subtotal.toFixed(2)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalRowLabel}>Tax ({taxRate || '0'}%)</Text>
            <Text style={styles.totalRowValue}>${tax.toFixed(2)}</Text>
          </View>
          <View style={[styles.totalRow, styles.grandTotalRow]}>
            <Text style={styles.grandTotalLabel}>Total</Text>
            <Text style={styles.grandTotalValue}>${total.toFixed(2)}</Text>
          </View>
        </View>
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
  sectionLabel: { fontSize: 16, fontFamily: 'Inter_600SemiBold', color: Colors.text },
  clientSelected: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, padding: 14, borderRadius: 12, gap: 10, borderWidth: 1, borderColor: Colors.borderLight },
  clientAvatar: { width: 36, height: 36, borderRadius: 10, backgroundColor: Colors.primaryMuted, alignItems: 'center', justifyContent: 'center' },
  clientAvatarText: { fontSize: 13, fontFamily: 'Inter_600SemiBold', color: Colors.primary },
  clientSelectedName: { flex: 1, fontSize: 15, fontFamily: 'Inter_500Medium', color: Colors.text },
  clientList: { gap: 6 },
  clientOption: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, padding: 12, borderRadius: 12, gap: 10, borderWidth: 1, borderColor: Colors.borderLight },
  clientOptionName: { fontSize: 15, fontFamily: 'Inter_500Medium', color: Colors.text },
  noClients: { fontSize: 14, fontFamily: 'Inter_400Regular', color: Colors.textSecondary, textAlign: 'center', paddingVertical: 20 },
  cartSection: { backgroundColor: Colors.surface, borderRadius: 14, padding: 14, gap: 10, borderWidth: 1, borderColor: Colors.borderLight },
  cartItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cartInfo: { flex: 1 },
  cartName: { fontSize: 15, fontFamily: 'Inter_500Medium', color: Colors.text },
  cartPrice: { fontSize: 12, fontFamily: 'Inter_400Regular', color: Colors.textSecondary },
  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyBtn: { width: 30, height: 30, borderRadius: 8, backgroundColor: Colors.surfaceSecondary, alignItems: 'center', justifyContent: 'center' },
  qtyText: { fontSize: 16, fontFamily: 'Inter_600SemiBold', color: Colors.text, minWidth: 20, textAlign: 'center' },
  cartTotal: { fontSize: 15, fontFamily: 'Inter_600SemiBold', color: Colors.text, minWidth: 60, textAlign: 'right' },
  invItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, padding: 14, borderRadius: 12, gap: 12, borderWidth: 1, borderColor: Colors.borderLight },
  invIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: Colors.primaryMuted, alignItems: 'center', justifyContent: 'center' },
  invInfo: { flex: 1 },
  invName: { fontSize: 15, fontFamily: 'Inter_500Medium', color: Colors.text },
  invDetail: { fontSize: 13, fontFamily: 'Inter_400Regular', color: Colors.textSecondary },
  selectedBadge: { backgroundColor: Colors.primaryMuted, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  selectedText: { fontSize: 14, fontFamily: 'Inter_600SemiBold', color: Colors.primary },
  emptyInv: { alignItems: 'center', paddingVertical: 20 },
  emptyText: { fontSize: 14, fontFamily: 'Inter_400Regular', color: Colors.textSecondary },
  row: { flexDirection: 'row', gap: 12 },
  fieldGroup: { gap: 6 },
  label: { fontSize: 14, fontFamily: 'Inter_500Medium', color: Colors.textSecondary },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    fontFamily: 'Inter_400Regular',
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  totalSection: { backgroundColor: Colors.surface, borderRadius: 14, padding: 16, gap: 8, borderWidth: 1, borderColor: Colors.borderLight },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  totalRowLabel: { fontSize: 14, fontFamily: 'Inter_400Regular', color: Colors.textSecondary },
  totalRowValue: { fontSize: 14, fontFamily: 'Inter_500Medium', color: Colors.text },
  grandTotalRow: { borderTopWidth: 1, borderTopColor: Colors.borderLight, paddingTop: 10, marginTop: 4 },
  grandTotalLabel: { fontSize: 16, fontFamily: 'Inter_600SemiBold', color: Colors.text },
  grandTotalValue: { fontSize: 20, fontFamily: 'Inter_700Bold', color: Colors.primary },
});
