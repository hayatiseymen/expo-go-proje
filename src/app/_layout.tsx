import React, { useState, useEffect, useRef } from 'react';
import { Tabs } from 'expo-router';
import { Text, View, DeviceEventEmitter } from 'react-native';
import tw from 'twrnc';
import { supabase } from '../lib/supabase';
import { fetchCart, getCartTotalCount } from '../lib/userData';

function CartIcon({ focused }: { focused: boolean }) {
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    const syncCart = async (userId?: string) => {
      if (!userId) {
        setCartCount(0);
        return;
      }
      const items = await fetchCart(userId);
      setCartCount(getCartTotalCount(items));
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      syncCart(session?.user?.id);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      syncCart(session?.user?.id);
    });

    const listener = DeviceEventEmitter.addListener('cartUpdated', (cart: any[]) => {
      setCartCount(getCartTotalCount(cart));
    });

    return () => {
      listener.remove();
      authListener.subscription.unsubscribe();
    };
  }, []);

  return (
    <View style={tw`relative`}>
      <Text style={tw`text-2xl ${focused ? '' : 'opacity-60'}`}>🛒</Text>
      {cartCount > 0 && (
        <View style={tw`absolute -top-1 -right-2 bg-[#D25E38] min-w-4 h-4 px-1 rounded-full items-center justify-center`}>
          <Text style={tw`text-white text-[9px] font-bold`}>{cartCount}</Text>
        </View>
      )}
    </View>
  );
}

function ToastBanner() {
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('showToast', (payload: any) => {
      setToast(payload);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setToast(null);
      }, 2200);
    });

    return () => {
      sub.remove();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!toast) return null;

  const bgClass =
    toast.type === 'error'
      ? 'bg-red-600'
      : toast.type === 'info'
      ? 'bg-gray-800'
      : 'bg-[#10B981]';

  return (
    <View
      pointerEvents="none"
      style={tw`absolute top-12 left-4 right-4 z-50 items-center`}
    >
      <View style={tw`${bgClass} px-5 py-3 rounded-2xl shadow-lg max-w-sm`}>
        <Text style={tw`text-white font-bold text-sm text-center`}>{toast.message}</Text>
      </View>
    </View>
  );
}

export default function Layout() {
  return (
    <View style={tw`flex-1`}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: '#D25E38',
          tabBarInactiveTintColor: '#6B7280',
          tabBarStyle: tw`bg-white pt-2 h-16 border-t border-gray-200 shadow-lg`,
          tabBarLabelStyle: tw`font-bold text-[10px] mb-1`,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Ana Sayfa',
            tabBarIcon: ({ focused }) => <Text style={tw`text-2xl ${focused ? '' : 'opacity-60'}`}>🏠</Text>,
          }}
        />
        <Tabs.Screen
          name="product"
          options={{
            title: 'Tüm Menü',
            tabBarIcon: ({ focused }) => <Text style={tw`text-2xl ${focused ? '' : 'opacity-60'}`}>🍔</Text>,
          }}
        />
        <Tabs.Screen
          name="favorites"
          options={{
            title: 'Favoriler',
            tabBarIcon: ({ focused }) => <Text style={tw`text-2xl ${focused ? '' : 'opacity-60'}`}>❤️</Text>,
          }}
        />
        <Tabs.Screen
          name="cart"
          options={{
            title: 'Sepetim',
            tabBarIcon: ({ focused }) => <CartIcon focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="product-detail"
          options={{
            tabBarButton: () => null,
            tabBarItemStyle: { display: 'none' },
            tabBarStyle: { display: 'none' },
          }}
        />
      </Tabs>
      <ToastBanner />
    </View>
  );
}