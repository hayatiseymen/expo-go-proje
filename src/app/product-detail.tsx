import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  DeviceEventEmitter,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import tw from 'twrnc';
import { supabase } from '../lib/supabase';
import {
  calculatePrice,
  fetchFavorites,
  toggleFavoriteInDb,
  fetchCart,
  getCartTotalCount,
} from '../lib/userData';
import CartButton from '../components/CartButton';
import { Ionicons } from '@expo/vector-icons';

function parseStringArray(value: any): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export default function ProductDetail() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const [item, setItem] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<any[]>([]);
  const [favorites, setFavorites] = useState<any[]>([]);
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    const syncUserData = (userId?: string) => {
      if (userId) {
        fetchFavorites(userId).then(setFavorites);
        fetchCart(userId).then(setCart);
      } else {
        setFavorites([]);
        setCart([]);
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      syncUserData(session?.user?.id);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      syncUserData(newSession?.user?.id);
    });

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
        <ActivityIndicator size="large" color="#D25E38" style={tw`mb-3`} />
        <Text style={tw`text-gray-600 text-base font-semibold`}>Ürün yükleniyor...</Text>
      </View>
    );
  }

  if (!item) {
    return (
      <View style={tw`flex-1 items-center justify-center bg-white px-5`}>
        <View style={tw`w-16 h-16 rounded-full bg-red-50 items-center justify-center mb-3`}>
          <Ionicons name="alert-circle-outline" size={34} color="#EF4444" />
        </View>
        <Text style={tw`text-gray-800 text-xl font-bold mb-2`}>Ürün Bilgisi Alınamadı</Text>
        <TouchableOpacity onPress={handleGoBack} style={tw`mt-4 bg-[#D25E38] px-6 py-3.5 rounded-xl`}>
          <Text style={tw`text-white font-bold text-base`}>Geri Dön</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isFav = favorites.some((fav) => fav.id === item.id);
  const price = calculatePrice(item.id);
  const cartItem = cart.find((c) => c.id === item.id);
  const qty = cartItem ? cartItem.adet || 1 : 0;
  const displayTotal = qty > 0 ? price * qty : price;
  const cartTotalCount = getCartTotalCount(cart);

  const toggleFavorite = async () => {
    if (!session?.user?.id) return;
    const updated = await toggleFavoriteInDb(session.user.id, item, favorites);
    setFavorites(updated);
  };

  const ingredientsList = parseStringArray(item.ingredients);
  const instructionsList = parseStringArray(item.instructions);
  const mealTypesList = parseStringArray(item.meal_type);
  const tagsList = parseStringArray(item.tags);

  return (
    <View style={tw`flex-1 bg-white`}>
      <StatusBar style="light" />

      <View style={tw`relative h-80`}>
        <Image source={{ uri: item.image }} style={tw`w-full h-full`} resizeMode="cover" />
        <View style={tw`absolute top-12 left-4 right-4 flex-row justify-between items-center`}>
          <TouchableOpacity
            onPress={handleGoBack}
            style={tw`bg-black/50 w-10 h-10 rounded-full items-center justify-center`}
          >
            <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={tw`flex-row gap-2.5`}>
            {session && (
              <TouchableOpacity
                onPress={toggleFavorite}
                style={tw`bg-black/50 w-10 h-10 rounded-full items-center justify-center`}
              >
                <Ionicons
                  name={isFav ? 'heart' : 'heart-outline'}
                  size={20}
                  color={isFav ? '#EF4444' : '#FFFFFF'}
                />
              </TouchableOpacity>
            )}

            {session && (
              <TouchableOpacity
                onPress={() => router.push('/cart')}
                style={tw`bg-black/50 w-10 h-10 rounded-full items-center justify-center relative`}
              >
                <Ionicons name="bag-handle-outline" size={20} color="#FFFFFF" />
                {cartTotalCount > 0 && (
                  <View
                    style={tw`absolute -top-1 -right-1 bg-[#D25E38] min-w-5 h-5 px-1 rounded-full items-center justify-center`}
                  >
                    <Text style={tw`text-white text-[10px] font-bold`}>{cartTotalCount}</Text>
                  </View>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      <ScrollView
        style={tw`flex-1 -mt-6 bg-white rounded-t-3xl px-5 pt-6 ${session ? 'mb-24' : ''}`}
        contentContainerStyle={tw`pb-8`}
        showsVerticalScrollIndicator={false}
      >
        <View style={tw`flex-row justify-between items-start mb-3`}>
          <View style={tw`flex-1 mr-4`}>
            <Text style={tw`text-2xl font-extrabold text-gray-800`}>{item.isim}</Text>
            {item.cuisine ? (
              <View style={tw`flex-row items-center gap-1 mt-1`}>
                <Ionicons name="globe-outline" size={14} color="#6B7280" />
                <Text style={tw`text-sm text-gray-500 font-medium`}>{item.cuisine} Mutfağı</Text>
              </View>
            ) : null}
          </View>
          <Text style={tw`text-[#D25E38] text-2xl font-extrabold`}>{price} ₺</Text>
        </View>

        <View style={tw`flex-row items-center mb-5 gap-2 flex-wrap`}>
          <View style={tw`flex-row items-center gap-1 bg-yellow-100 px-3 py-1.5 rounded-lg`}>
            <Ionicons name="star" size={14} color="#CA8A04" />
            <Text style={tw`text-yellow-700 text-sm font-bold`}>
              {item.rating} ({item.review_count})
            </Text>
          </View>

          {item.servings ? (
            <View style={tw`flex-row items-center gap-1 bg-gray-100 px-3 py-1.5 rounded-lg`}>
              <Ionicons name="people-outline" size={14} color="#4B5563" />
              <Text style={tw`text-gray-700 text-sm font-medium`}>{item.servings} Kişilik</Text>
            </View>
          ) : null}

          <View style={tw`flex-row items-center gap-1 bg-gray-100 px-3 py-1.5 rounded-lg`}>
            <Ionicons name="time-outline" size={14} color="#4B5563" />
            <Text style={tw`text-gray-700 text-sm font-medium`}>
              Hazırlık: {item.prep_time_minutes} dk
            </Text>
          </View>

          {item.cook_time_minutes !== undefined && item.cook_time_minutes !== null ? (
            <View style={tw`flex-row items-center gap-1 bg-gray-100 px-3 py-1.5 rounded-lg`}>
              <Ionicons name="timer-outline" size={14} color="#4B5563" />
              <Text style={tw`text-gray-700 text-sm font-medium`}>
                Pişirme: {item.cook_time_minutes} dk
              </Text>
            </View>
          ) : null}

          <View style={tw`flex-row items-center gap-1 bg-gray-100 px-3 py-1.5 rounded-lg`}>
            <Ionicons name="flame-outline" size={14} color="#EA580C" />
            <Text style={tw`text-gray-700 text-sm font-medium`}>
              {item.calories_per_serving} kcal
            </Text>
          </View>

          <View style={tw`flex-row items-center gap-1 bg-gray-100 px-3 py-1.5 rounded-lg`}>
            <Ionicons name="speedometer-outline" size={14} color="#4B5563" />
            <Text style={tw`text-gray-700 text-sm font-medium`}>{item.difficulty}</Text>
          </View>
        </View>

        {mealTypesList.length > 0 && (
          <View style={tw`mb-5`}>
            <Text style={tw`text-sm font-bold text-gray-500 mb-2`}>Öğün</Text>
            <View style={tw`flex-row flex-wrap gap-2`}>
              {mealTypesList.map((meal, idx) => (
                <View
                  key={idx}
                  style={tw`flex-row items-center gap-1 bg-[#D25E38]/10 border border-[#D25E38]/20 px-3 py-1.5 rounded-full`}
                >
                  <Ionicons name="restaurant-outline" size={12} color="#D25E38" />
                  <Text style={tw`text-[#D25E38] text-xs font-bold`}>{meal}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {tagsList.length > 0 && (
          <View style={tw`mb-6`}>
            <Text style={tw`text-sm font-bold text-gray-500 mb-2`}>Etiketler</Text>
            <View style={tw`flex-row flex-wrap gap-2`}>
              {tagsList.map((tag, idx) => (
                <View
                  key={idx}
                  style={tw`bg-gray-100 border border-gray-200 px-3 py-1 rounded-full`}
                >
                  <Text style={tw`text-gray-600 text-xs font-semibold`}>#{tag}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <Text style={tw`text-lg font-bold text-gray-800 mb-3`}>Malzemeler</Text>
        <View style={tw`bg-gray-50 p-4 rounded-2xl mb-6 border border-gray-100`}>
          {ingredientsList.map((ing: string, i: number) => (
            <View key={i} style={tw`flex-row items-center mb-2`}>
              <View style={tw`w-2 h-2 bg-[#D25E38] rounded-full mr-3`} />
              <Text style={tw`text-gray-700 text-base flex-1`}>{ing}</Text>
            </View>
          ))}
        </View>

        <Text style={tw`text-lg font-bold text-gray-800 mb-3`}>Hazırlanışı</Text>
        <View style={tw`mb-6`}>
          {instructionsList.map((inst: string, i: number) => (
            <View key={i} style={tw`flex-row items-start mb-4`}>
              <View
                style={tw`w-6 h-6 bg-[#D25E38]/10 rounded-full mr-3 items-center justify-center mt-0.5`}
              >
                <Text style={tw`text-[#D25E38] font-bold text-xs`}>{i + 1}</Text>
              </View>
              <Text style={tw`text-gray-600 text-base leading-6 flex-1`}>{inst}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {session && (
        <View
          style={tw`absolute bottom-0 left-0 right-0 bg-white border-t border-gray-100 px-5 pt-4 pb-6 flex-row items-center justify-between`}
        >
          <View>
            <Text style={tw`text-gray-500 text-xs font-bold`}>
              {qty > 0 ? `Toplam (${qty} adet)` : 'Toplam Tutar'}
            </Text>
            <Text style={tw`text-[#D25E38] text-xl font-extrabold`}>{displayTotal} ₺</Text>
          </View>
          <CartButton
            item={item}
            cart={cart}
            session={session}
            onRequireLogin={() => {}}
            size="lg"
            label="Sepete Ekle"
          />
        </View>
      )}
    </View>
  );
}