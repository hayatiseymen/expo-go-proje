import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, DeviceEventEmitter } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import tw from 'twrnc';
import { supabase } from '../lib/supabase';
import {
  calculatePrice,
  fetchFavorites,
  removeFavoriteInDb,
  addToCartInDb,
} from '../lib/userData';
import UserMenu from '../components/UserMenu';

export default function Favorites() {
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [favorites, setFavorites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loginSignal, setLoginSignal] = useState(0);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user?.id) {
        fetchFavorites(session.user.id).then((list) => {
          setFavorites(list);
          setLoading(false);
        });
      } else {
        setFavorites([]);
        setLoading(false);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (newSession?.user?.id) {
        fetchFavorites(newSession.user.id).then(setFavorites);
      } else {
        setFavorites([]);
      }
    });

    const favListener = DeviceEventEmitter.addListener('favoritesUpdated', setFavorites);

    return () => {
      favListener.remove();
      authListener.subscription.unsubscribe();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (session?.user?.id) {
        fetchFavorites(session.user.id).then(setFavorites);
      }
    }, [session?.user?.id])
  );

  const removeFavorite = async (idToRemove: number) => {
    if (!session?.user?.id) return;
    const updated = await removeFavoriteInDb(session.user.id, idToRemove, favorites);
    setFavorites(updated);
  };

  const addToCart = async (item: any) => {
    if (!session?.user?.id) {
      setLoginSignal((n) => n + 1);
      return;
    }
    await addToCartInDb(session.user.id, item);
  };

  const goDetail = async (item: any) => {
    await AsyncStorage.setItem('selected_product', JSON.stringify(item));
    await AsyncStorage.setItem('return_to', '/favorites');
    router.push('/product-detail');
  };

  return (
    <View style={tw`flex-1 bg-white pt-12`}>
      <View style={tw`flex-row justify-between items-center mb-6 px-5`}>
        <Text style={tw`text-2xl font-bold text-[#D25E38]`}>Favorilerim</Text>
        <UserMenu openLoginSignal={loginSignal} />
      </View>

      {!session ? (
        <View style={tw`flex-1 items-center justify-center px-6`}>
          <Text style={tw`text-5xl mb-4`}>🔒</Text>
          <Text style={tw`text-gray-600 text-base text-center font-medium mb-5`}>
            Favorilerinizi görmek ve kaydetmek için giriş yapın.
          </Text>
          <TouchableOpacity
            onPress={() => setLoginSignal((n) => n + 1)}
            style={tw`bg-[#D25E38] px-7 py-3.5 rounded-xl`}
          >
            <Text style={tw`text-white font-bold text-base`}>Giriş Yap</Text>
          </TouchableOpacity>
        </View>
      ) : loading ? (
        <View style={tw`flex-1 items-center justify-center`}>
          <Text style={tw`text-gray-500 text-base`}>Yükleniyor...</Text>
        </View>
      ) : favorites.length === 0 ? (
        <View style={tw`flex-1 items-center justify-center`}>
          <Text style={tw`text-5xl mb-4`}>💔</Text>
          <Text style={tw`text-gray-500 text-lg`}>Henüz favori yemeğin yok.</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} style={tw`flex-1 px-5`}>
          {favorites.map((item: any) => {
            const totalTime = (item.prep_time_minutes ?? 0) + (item.cook_time_minutes ?? 0);
            return (
              <View
                key={item.id}
                style={tw`flex-row bg-gray-50 p-3 rounded-2xl mb-4 border border-gray-100 items-center relative`}
              >
                <TouchableOpacity onPress={() => goDetail(item)}>
                  <Image source={{ uri: item.image }} style={tw`w-20 h-20 rounded-xl mr-3`} />
                </TouchableOpacity>

                <View style={tw`flex-1`}>
                  <TouchableOpacity onPress={() => goDetail(item)}>
                    <Text style={tw`font-bold text-gray-800 text-base mb-1.5`} numberOfLines={1}>
                      {item.isim}
                    </Text>
                  </TouchableOpacity>

                  <View style={tw`flex-row flex-wrap items-center gap-1 mb-1.5`}>
                    <Text style={tw`text-[10px] text-yellow-700 font-bold bg-yellow-100 px-1.5 py-0.5 rounded-md overflow-hidden`}>
                      ⭐ {item.rating}
                    </Text>
                    <Text style={tw`text-[10px] text-gray-600 font-medium bg-white border border-gray-200 px-1.5 py-0.5 rounded-md overflow-hidden`}>
                      ⏱️ {totalTime} dk
                    </Text>
                    {item.servings ? (
                      <Text style={tw`text-[10px] text-gray-600 font-medium bg-white border border-gray-200 px-1.5 py-0.5 rounded-md overflow-hidden`}>
                        👥 {item.servings} Kişilik
                      </Text>
                    ) : null}
                    <Text style={tw`text-[10px] text-gray-600 font-medium bg-white border border-gray-200 px-1.5 py-0.5 rounded-md overflow-hidden`}>
                      🔥 {item.calories_per_serving} kcal
                    </Text>
                  </View>

                  <Text style={tw`text-[#D25E38] font-extrabold text-lg`}>{calculatePrice(item.id)} ₺</Text>
                </View>

                <View style={tw`flex-col justify-center items-end ml-2`}>
                  <TouchableOpacity
                    onPress={() => addToCart(item)}
                    style={tw`bg-[#D25E38] px-4 py-2 rounded-lg w-18 items-center mb-2`}
                  >
                    <Text style={tw`text-white text-xs font-bold`}>Ekle</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => removeFavorite(item.id)}
                    style={tw`bg-red-50 px-4 py-2 rounded-lg w-18 items-center`}
                  >
                    <Text style={tw`text-red-500 text-xs font-bold`}>Çıkar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}