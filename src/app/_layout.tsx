import React, { useState, useEffect, useRef } from 'react';
import { Tabs } from 'expo-router';
import { Text, View, DeviceEventEmitter, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import tw from 'twrnc';
import { supabase } from '../lib/supabase';
import { fetchCart, getCartTotalCount } from '../lib/userData';

function CartIcon({ focused, color }: { focused: boolean; color: any }) {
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
    <View style={tw`relative items-center justify-center w-8 h-6`}>
      <Ionicons
        name={focused ? 'bag-handle' : 'bag-handle-outline'}
        size={22}
        color={color as string}
      />
      {cartCount > 0 && (
        <View
          style={{
            position: 'absolute',
            top: -3,
            right: 0,
            backgroundColor: '#D25E38',
            minWidth: 16,
            height: 16,
            paddingHorizontal: 4,
            borderRadius: 999,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1.5,
            borderColor: '#FFFFFF',
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 9, fontWeight: '800', lineHeight: 11 }}>
            {cartCount}
          </Text>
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
    <View style={tw`flex-1 bg-[#F9FAFB]`}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: '#D25E38',
          tabBarInactiveTintColor: '#6B7280',
          tabBarStyle: {
            position: 'absolute',
            bottom: Platform.OS === 'ios' ? 24 : 18,
            marginHorizontal: 14,
            height: 68,
            backgroundColor: '#FFFFFF',
            borderRadius: 34,
            borderTopWidth: 0,
            paddingTop: 0,
            paddingBottom: 0,
            elevation: 10,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.12,
            shadowRadius: 14,
          },
          tabBarItemStyle: {
            height: 68,
            paddingVertical: 8,
            justifyContent: 'center',
            alignItems: 'center',
          },
          tabBarIconStyle: {
            marginBottom: 2,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            lineHeight: 15,
            fontWeight: '700',
            marginTop: 0,
            marginBottom: 0,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Ana Sayfa',
            tabBarIcon: ({ focused, color }) => (
              <Ionicons name={focused ? 'home' : 'home-outline'} size={22} color={color as string} />
            ),
          }}
        />
        <Tabs.Screen
          name="product"
          options={{
            title: 'Keşfet',
            tabBarIcon: ({ focused, color }) => (
              <Ionicons name={focused ? 'restaurant' : 'restaurant-outline'} size={22} color={color as string} />
            ),
          }}
        />
        <Tabs.Screen
          name="favorites"
          options={{
            title: 'Favoriler',
            tabBarIcon: ({ focused, color }) => (
              <Ionicons name={focused ? 'heart' : 'heart-outline'} size={22} color={color as string} />
            ),
          }}
        />
        <Tabs.Screen
          name="cart"
          options={{
            title: 'Sepet',
            tabBarIcon: ({ focused, color }) => <CartIcon focused={focused} color={color} />,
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