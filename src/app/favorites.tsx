import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, DeviceEventEmitter, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import tw from 'twrnc';

export default function Favorites() {
  const router = useRouter();
  const [favorites, setFavorites] = useState<any[]>([]);
  const [cart, setCart] = useState<any[]>([]);

  useEffect(() => {
    AsyncStorage.getItem('local_favs').then(res => { if (res) setFavorites(JSON.parse(res)); });
    AsyncStorage.getItem('local_cart').then(res => { if (res) setCart(JSON.parse(res)); });

    const cartListener = DeviceEventEmitter.addListener('cartUpdated', setCart);
    const favListener = DeviceEventEmitter.addListener('favoritesUpdated', setFavorites);
    
    return () => {
      cartListener.remove();
      favListener.remove();
    };
  }, []);

  const removeFavorite = async (idToRemove: number) => {
    const newFavs = favorites.filter((item) => item.id !== idToRemove);
    setFavorites(newFavs);
    await AsyncStorage.setItem('local_favs', JSON.stringify(newFavs));
    DeviceEventEmitter.emit('favoritesUpdated', newFavs);
  };

  const addToCart = async (item: any) => {
    const newCart = [...cart, item];
    setCart(newCart);
    await AsyncStorage.setItem('local_cart', JSON.stringify(newCart));
    DeviceEventEmitter.emit('cartUpdated', newCart);
    Alert.alert("Sepete Eklendi", `${item.isim} sepete eklendi!`);
  };

  const goDetail = async (item: any) => {
    await AsyncStorage.setItem('selected_product', JSON.stringify(item));
    await AsyncStorage.setItem('return_to', '/favorites');
    router.push('/product-detail');
  };

  const calculatePrice = (id: number) => Math.floor(id * 3 + 80);

  return (
    <View style={tw`flex-1 bg-white pt-12`}>
      <View style={tw`flex-row items-center mb-6 px-5`}>
        <Text style={tw`text-2xl font-bold text-[#D25E38]`}>Favorilerim</Text>
      </View>

      {favorites.length === 0 ? (
        <View style={tw`flex-1 items-center justify-center`}>
          <Text style={tw`text-5xl mb-4`}>💔</Text>
          <Text style={tw`text-gray-500 text-lg`}>Henüz favori yemeğin yok.</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} style={tw`flex-1 px-5`}>
          {favorites.map((item: any, index: number) => (
            <View key={index} style={tw`flex-row bg-gray-50 p-3 rounded-2xl mb-4 border border-gray-100 items-center relative`}>
              <TouchableOpacity onPress={() => goDetail(item)}>
                <Image source={{ uri: item.image }} style={tw`w-20 h-20 rounded-xl mr-4`} />
              </TouchableOpacity>
              
              <View style={tw`flex-1`}>
                <TouchableOpacity onPress={() => goDetail(item)}>
                  <Text style={tw`font-bold text-gray-800 text-base mb-1`} numberOfLines={1}>{item.isim}</Text>
                </TouchableOpacity>
                <View style={tw`flex-row items-center mb-1`}>
                  <Text style={tw`text-xs text-gray-500`}>⭐ {item.rating}</Text>
                  <Text style={tw`text-xs text-gray-400 ml-2`}>🛵 {item.prep_time_minutes} dk</Text>
                </View>
                <Text style={tw`text-[#D25E38] font-extrabold text-lg`}>{calculatePrice(item.id)} ₺</Text>
              </View>

              <View style={tw`flex-col justify-center items-end ml-2`}>
                <TouchableOpacity onPress={() => addToCart(item)} style={tw`bg-[#D25E38] px-4 py-2 rounded-lg w-18 items-center mb-2`}>
                  <Text style={tw`text-white text-xs font-bold`}>Ekle</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => removeFavorite(item.id)} style={tw`bg-red-50 px-4 py-2 rounded-lg w-18 items-center`}>
                  <Text style={tw`text-red-500 text-xs font-bold`}>Çıkar</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}