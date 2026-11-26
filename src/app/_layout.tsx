import React, { useState, useEffect } from 'react';
import { Tabs } from 'expo-router';
import { Text, View, DeviceEventEmitter } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import tw from 'twrnc';

function CartIcon({ focused }: { focused: boolean }) {
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    AsyncStorage.getItem('local_cart').then(res => {
      if (res) setCartCount(JSON.parse(res).length);
    });
    const listener = DeviceEventEmitter.addListener('cartUpdated', (cart) => setCartCount(cart.length));
    return () => listener.remove();
  }, []);

  return (
    <View style={tw`relative`}>
      <Text style={tw`text-2xl ${focused ? '' : 'opacity-60'}`}>🛒</Text>
      {cartCount > 0 && (
        <View style={tw`absolute -top-1 -right-2 bg-[#D25E38] w-4 h-4 rounded-full items-center justify-center`}>
          <Text style={tw`text-white text-[9px] font-bold`}>{cartCount}</Text>
        </View>
      )}
    </View>
  );
}

export default function Layout() {
  return (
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
          tabBarIcon: ({ focused }) => <Text style={tw`text-2xl ${focused ? '' : 'opacity-60'}`}>🏠</Text> 
        }} 
      />
      <Tabs.Screen 
        name="product" 
        options={{ 
          title: 'Tüm Menü', 
          tabBarIcon: ({ focused }) => <Text style={tw`text-2xl ${focused ? '' : 'opacity-60'}`}>🍔</Text> 
        }} 
      />
      <Tabs.Screen 
        name="favorites" 
        options={{ 
          title: 'Favoriler', 
          tabBarIcon: ({ focused }) => <Text style={tw`text-2xl ${focused ? '' : 'opacity-60'}`}>❤️</Text> 
        }} 
      />
      <Tabs.Screen 
        name="cart" 
        options={{ 
          title: 'Sepetim', 
          tabBarIcon: ({ focused }) => <CartIcon focused={focused} /> 
        }} 
      />
      {/* 5. sekmenin sağda boşluk bırakmasını engeller ve 4 ikonu tam ortalar */}
      <Tabs.Screen 
        name="product-detail" 
        options={{ 
          tabBarButton: () => null,
          tabBarItemStyle: { display: 'none' },
          tabBarStyle: { display: 'none' } 
        }} 
      />
    </Tabs>
  );
}