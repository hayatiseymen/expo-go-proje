import React, { useState } from 'react';
import { View, Text, TouchableOpacity, DeviceEventEmitter } from 'react-native';
import tw from 'twrnc';
import { supabase } from '../lib/supabase';
import { addToCartInDb, fetchCart } from '../lib/userData';

type CartButtonProps = {
  item: any;
  cart: any[];
  session: any;
  onRequireLogin: () => void;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
};

export default function CartButton({
  item,
  cart,
  session,
  onRequireLogin,
  size = 'md',
  label,
}: CartButtonProps) {
  const [busy, setBusy] = useState(false);

  const cartItem = cart.find((c) => c.id === item.id);
  const qty = cartItem ? cartItem.adet || 1 : 0;

  const handleIncrease = async () => {
    if (!session?.user?.id) {
      onRequireLogin();
      return;
    }
    if (busy) return;
    setBusy(true);
    const updated = await addToCartInDb(session.user.id, item);
    if (updated) {
      DeviceEventEmitter.emit('cartUpdated', updated);
    }
    setBusy(false);
  };

  const handleDecrease = async () => {
    if (!session?.user?.id) {
      onRequireLogin();
      return;
    }
    if (busy) return;
    setBusy(true);

    if (qty <= 1) {
      await supabase
        .from('sepet')
        .delete()
        .eq('user_id', session.user.id)
        .eq('product_id', item.id);
    } else {
      await supabase
        .from('sepet')
        .update({ adet: qty - 1 })
        .eq('user_id', session.user.id)
        .eq('product_id', item.id);
    }

    const updated = await fetchCart(session.user.id);
    DeviceEventEmitter.emit('cartUpdated', updated);
    setBusy(false);
  };

  const isSmall = size === 'sm';
  const isLarge = size === 'lg';

  // Sepette yoksa:
  if (qty === 0) {
    if (isLarge) {
      return (
        <TouchableOpacity
          onPress={handleIncrease}
          disabled={busy}
          activeOpacity={0.85}
          style={tw`bg-[#D25E38] px-8 py-4 rounded-2xl items-center justify-center shadow-sm`}
        >
          <Text style={tw`text-white text-base font-bold`}>
            {label || 'Sepete Ekle'}
          </Text>
        </TouchableOpacity>
      );
    }

    if (label) {
      return (
        <TouchableOpacity
          onPress={handleIncrease}
          disabled={busy}
          activeOpacity={0.85}
          style={tw`bg-[#D25E38] px-4 h-9 rounded-full flex-row items-center justify-center shadow-sm`}
        >
          <Text style={tw`text-white text-sm font-bold`}>{label}</Text>
        </TouchableOpacity>
      );
    }

    return (
      <TouchableOpacity
        onPress={handleIncrease}
        disabled={busy}
        activeOpacity={0.8}
        style={tw`bg-[#D25E38] ${isSmall ? 'w-8 h-8' : 'w-9 h-9'} rounded-full items-center justify-center shadow-sm`}
      >
        <Text style={tw`text-white ${isSmall ? 'text-lg leading-5' : 'text-xl leading-6'} font-bold`}>
          +
        </Text>
      </TouchableOpacity>
    );
  }

  // Sepette varsa (− adet + sayacı):
  if (isLarge) {
    return (
      <View style={tw`flex-row items-center bg-[#D25E38] rounded-2xl px-2 py-2 shadow-sm`}>
        <TouchableOpacity
          onPress={handleDecrease}
          disabled={busy}
          activeOpacity={0.7}
          style={tw`w-10 h-10 items-center justify-center rounded-xl bg-white/15`}
        >
          <Text style={tw`text-white font-bold text-xl`}>−</Text>
        </TouchableOpacity>

        <Text style={tw`text-white font-extrabold text-lg min-w-[44px] text-center`}>
          {qty}
        </Text>

        <TouchableOpacity
          onPress={handleIncrease}
          disabled={busy}
          activeOpacity={0.7}
          style={tw`w-10 h-10 items-center justify-center rounded-xl bg-white/15`}
        >
          <Text style={tw`text-white font-bold text-xl`}>+</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View
      style={tw`flex-row items-center bg-[#D25E38] rounded-full ${isSmall ? 'h-8 px-1' : 'h-9 px-1.5'} shadow-sm`}
    >
      <TouchableOpacity
        onPress={handleDecrease}
        disabled={busy}
        activeOpacity={0.7}
        style={tw`${isSmall ? 'w-6 h-6' : 'w-7 h-7'} items-center justify-center rounded-full`}
      >
        <Text style={tw`text-white font-bold ${isSmall ? 'text-sm' : 'text-base'}`}>−</Text>
      </TouchableOpacity>

      <Text style={tw`text-white font-extrabold ${isSmall ? 'text-xs min-w-[18px]' : 'text-sm min-w-[22px]'} text-center`}>
        {qty}
      </Text>

      <TouchableOpacity
        onPress={handleIncrease}
        disabled={busy}
        activeOpacity={0.7}
        style={tw`${isSmall ? 'w-6 h-6' : 'w-7 h-7'} items-center justify-center rounded-full`}
      >
        <Text style={tw`text-white font-bold ${isSmall ? 'text-sm' : 'text-base'}`}>+</Text>
      </TouchableOpacity>
    </View>
  );
}