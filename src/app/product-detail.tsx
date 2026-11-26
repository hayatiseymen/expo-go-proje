import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, DeviceEventEmitter, Alert } from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import tw from 'twrnc';
import { supabase } from '../lib/supabase';

export default function ProductDetail() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const [item, setItem] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<any[]>([]);
  const [favorites, setFavorites] = useState<any[]>([]);
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));

    AsyncStorage.getItem('local_cart').then(res => { if (res) setCart(JSON.parse(res)); });
    AsyncStorage.getItem('local_favs').then(res => { if (res) setFavorites(JSON.parse(res)); });

    const cartListener = DeviceEventEmitter.addListener('cartUpdated', setCart);
    const favListener = DeviceEventEmitter.addListener('favoritesUpdated', setFavorites);

    return () => {
      cartListener.remove();
      favListener.remove();
      authListener.subscription.unsubscribe();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      async function loadProduct() {
        setLoading(true);
        let targetId = params.id ? Number(Array.isArray(params.id) ? params.id[0] : params.id) : null;

        const cachedProduct = await AsyncStorage.getItem('selected_product');
        if (cachedProduct) {
          const parsed = JSON.parse(cachedProduct);
          if (isActive) {
            setItem(parsed);
            setLoading(false);
          }
          if (!targetId) targetId = Number(parsed.id);
        }

        if (targetId) {
          const { data, error } = await supabase
            .from('product2')
            .select('*')
            .eq('id', targetId)
            .maybeSingle();

          if (!error && data && isActive) {
            setItem(data);
          }
        }
        if (isActive) setLoading(false);
      }

      loadProduct();

      return () => {
        isActive = false;
      };
    }, [params.id])
  );

  // Geldiği sayfayı kontrol edip doğru sekmeye geri döndüren fonksiyon
  const handleGoBack = async () => {
    const returnTo = await AsyncStorage.getItem('return_to');
    if (returnTo) {
      router.push(returnTo as any);
    } else {
      router.push('/');
    }
  };

  if (loading && !item) {
    return (
      <View style={tw`flex-1 items-center justify-center bg-white`}>
        <Text style={tw`text-5xl mb-4`}>⏳</Text>
        <Text style={tw`text-gray-800 text-xl font-bold mb-2`}>Ürün Yükleniyor...</Text>
      </View>
    );
  }

  if (!item) {
    return (
      <View style={tw`flex-1 items-center justify-center bg-white px-5`}>
        <Text style={tw`text-5xl mb-2`}>❌</Text>
        <Text style={tw`text-gray-800 text-xl font-bold mb-2`}>Ürün Bilgisi Alınamadı</Text>
        <TouchableOpacity onPress={handleGoBack} style={tw`mt-4 bg-[#D25E38] px-6 py-3.5 rounded-xl`}>
          <Text style={tw`text-white font-bold text-base`}>Geri Dön</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isFav = favorites.some(fav => fav.id === item.id);
  const price = Math.floor(item.id * 3 + 80);

  const toggleFavorite = async () => {
    const newFavs = isFav ? favorites.filter(fav => fav.id !== item.id) : [...favorites, item];
    setFavorites(newFavs);
    await AsyncStorage.setItem('local_favs', JSON.stringify(newFavs));
    DeviceEventEmitter.emit('favoritesUpdated', newFavs);
  };

  const addToCart = async () => {
    const newCart = [...cart, item];
    setCart(newCart);
    await AsyncStorage.setItem('local_cart', JSON.stringify(newCart));
    DeviceEventEmitter.emit('cartUpdated', newCart);
    Alert.alert("Sepete Eklendi", `${item.isim} sepete eklendi!`);
  };

  const ingredientsList = Array.isArray(item.ingredients)
    ? item.ingredients
    : typeof item.ingredients === 'string'
    ? JSON.parse(item.ingredients || '[]')
    : [];

  const instructionsList = Array.isArray(item.instructions)
    ? item.instructions
    : typeof item.instructions === 'string'
    ? JSON.parse(item.instructions || '[]')
    : [];

  return (
    <View style={tw`flex-1 bg-white`}>
      <StatusBar style="light" />
      
      <View style={tw`relative h-80`}>
        <Image source={{ uri: item.image }} style={tw`w-full h-full`} resizeMode="cover" />
        <View style={tw`absolute top-12 left-4 right-4 flex-row justify-between items-center`}>
          <TouchableOpacity onPress={handleGoBack} style={tw`bg-black/50 p-3 rounded-full`}>
            <Text style={tw`text-white text-lg font-bold`}>←</Text>
          </TouchableOpacity>
          
          <View style={tw`flex-row gap-3`}>
            {session && (
              <TouchableOpacity onPress={toggleFavorite} style={tw`bg-black/50 p-3 rounded-full`}>
                <Text>{isFav ? '❤️' : '🤍'}</Text>
              </TouchableOpacity>
            )}
            
            {session && (
              <TouchableOpacity onPress={() => router.push('/cart')} style={tw`bg-black/50 p-3 rounded-full relative`}>
                <Text style={tw`text-white text-lg`}>🛒</Text>
                {cart.length > 0 && (
                  <View style={tw`absolute -top-1 -right-1 bg-[#D25E38] w-5 h-5 rounded-full items-center justify-center`}>
                    <Text style={tw`text-white text-[10px] font-bold`}>{cart.length}</Text>
                  </View>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      {/* Giriş yapılmışsa alt bar için mb-20 bırakır, giriş yapılmamışsa tam ekran (mb-0) uzanır */}
      <ScrollView 
        style={tw`flex-1 -mt-6 bg-white rounded-t-3xl px-5 pt-6 ${session ? 'mb-20' : ''}`} 
        contentContainerStyle={tw`pb-6`}
        showsVerticalScrollIndicator={false}
      >
        <View style={tw`flex-row justify-between items-start mb-3`}>
          <Text style={tw`text-2xl font-extrabold text-gray-800 flex-1 mr-4`}>{item.isim}</Text>
          <Text style={tw`text-[#D25E38] text-2xl font-extrabold`}>{price} ₺</Text>
        </View>

        <View style={tw`flex-row items-center mb-6 gap-3 flex-wrap`}>
          <Text style={tw`bg-yellow-100 text-yellow-700 px-3 py-1.5 rounded-lg text-sm font-bold`}>⭐ {item.rating} ({item.review_count})</Text>
          <Text style={tw`bg-gray-100 text-gray-600 px-3 py-1.5 rounded-lg text-sm font-medium`}>⏱️ {item.prep_time_minutes} dk</Text>
          <Text style={tw`bg-gray-100 text-gray-600 px-3 py-1.5 rounded-lg text-sm font-medium`}>🔥 {item.calories_per_serving} kcal</Text>
          <Text style={tw`bg-gray-100 text-gray-600 px-3 py-1.5 rounded-lg text-sm font-medium`}>🍳 {item.difficulty}</Text>
        </View>

        <Text style={tw`text-lg font-bold text-gray-800 mb-3`}>Malzemeler</Text>
        <View style={tw`bg-gray-50 p-4 rounded-2xl mb-6 border border-gray-100`}>
          {ingredientsList.map((ing: string, i: number) => (
            <View key={i} style={tw`flex-row items-center mb-2`}>
              <View style={tw`w-2 h-2 bg-[#D25E38] rounded-full mr-3`} />
              <Text style={tw`text-gray-700 text-base`}>{ing}</Text>
            </View>
          ))}
        </View>

        <Text style={tw`text-lg font-bold text-gray-800 mb-3`}>Hazırlanışı</Text>
        <View style={tw`mb-6`}>
          {instructionsList.map((inst: string, i: number) => (
            <View key={i} style={tw`flex-row items-start mb-4`}>
              <View style={tw`w-6 h-6 bg-[#D25E38]/10 rounded-full mr-3 items-center justify-center mt-0.5`}>
                <Text style={tw`text-[#D25E38] font-bold text-xs`}>{i + 1}</Text>
              </View>
              <Text style={tw`text-gray-600 text-base leading-6 flex-1`}>{inst}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {session && (
        <View style={tw`absolute bottom-0 left-0 right-0 bg-white border-t border-gray-100 p-4 flex-row items-center justify-between`}>
          <View>
            <Text style={tw`text-gray-500 text-xs font-bold`}>Toplam Tutar</Text>
            <Text style={tw`text-[#D25E38] text-xl font-extrabold`}>{price} ₺</Text>
          </View>
          <TouchableOpacity onPress={addToCart} style={tw`bg-[#D25E38] px-8 py-4 rounded-xl`}>
            <Text style={tw`text-white font-bold text-lg`}>Sepete Ekle</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}