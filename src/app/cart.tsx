import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, DeviceEventEmitter, Modal } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import tw from 'twrnc';

export default function Cart() {
  const router = useRouter();
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('local_cart').then(res => { if (res) setCartItems(JSON.parse(res)); });
    const cartListener = DeviceEventEmitter.addListener('cartUpdated', setCartItems);
    return () => cartListener.remove();
  }, []);

  const removeItem = async (indexToRemove: number) => {
    const newCart = cartItems.filter((_, index) => index !== indexToRemove);
    setCartItems(newCart);
    await AsyncStorage.setItem('local_cart', JSON.stringify(newCart));
    DeviceEventEmitter.emit('cartUpdated', newCart);
  };

  const completeOrder = async () => {
    setShowSuccessModal(false);
    setCartItems([]);
    await AsyncStorage.removeItem('local_cart');
    DeviceEventEmitter.emit('cartUpdated', []);
    router.push('/');
  };

  const goDetail = async (item: any) => {
    await AsyncStorage.setItem('selected_product', JSON.stringify(item));
    await AsyncStorage.setItem('return_to', '/cart');
    router.push('/product-detail');
  };

  const calculatePrice = (id: number) => Math.floor(id * 3 + 80);
  const totalPrice = cartItems.reduce((sum: number, item: any) => sum + calculatePrice(item.id), 0);

  return (
    <View style={tw`flex-1 bg-white pt-12`}>
      <View style={tw`flex-row items-center mb-6 px-5`}>
        <Text style={tw`text-2xl font-bold text-[#D25E38]`}>Sepetim</Text>
      </View>

      {cartItems.length === 0 ? (
        <View style={tw`flex-1 items-center justify-center`}>
          <Text style={tw`text-5xl mb-4`}>🛒</Text>
          <Text style={tw`text-gray-500 text-lg`}>Sepetiniz şu an boş.</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} style={tw`flex-1 px-5`}>
          {cartItems.map((item: any, index: number) => (
            <View key={index} style={tw`flex-row bg-gray-50 p-3 rounded-2xl mb-4 border border-gray-100 items-center`}>
              <TouchableOpacity onPress={() => goDetail(item)}>
                <Image source={{ uri: item.image }} style={tw`w-20 h-20 rounded-xl mr-4`} />
              </TouchableOpacity>
              <View style={tw`flex-1`}>
                <TouchableOpacity onPress={() => goDetail(item)}>
                  <Text style={tw`font-bold text-gray-800 text-base mb-1`} numberOfLines={1}>{item.isim}</Text>
                </TouchableOpacity>
                <Text style={tw`text-[#D25E38] font-extrabold text-lg`}>{calculatePrice(item.id)} ₺</Text>
              </View>
              <TouchableOpacity onPress={() => removeItem(index)} style={tw`p-2 bg-red-100 rounded-full ml-2`}>
                <Text style={tw`text-red-600 text-sm font-bold`}>🗑️</Text>
              </TouchableOpacity>
            </View>
          ))}

          <View style={tw`border-t border-gray-200 mt-4 pt-4 mb-10`}>
            <View style={tw`flex-row justify-between mb-4`}>
              <Text style={tw`text-lg font-bold text-gray-800`}>Toplam Tutar:</Text>
              <Text style={tw`text-xl font-extrabold text-[#D25E38]`}>{totalPrice} ₺</Text>
            </View>
            <TouchableOpacity onPress={() => setShowSuccessModal(true)} style={tw`bg-[#D25E38] py-4 rounded-xl items-center`}>
              <Text style={tw`text-white font-bold text-lg`}>Siparişi Tamamla</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      <Modal visible={showSuccessModal} transparent animationType="fade">
        <View style={tw`flex-1 bg-black/60 justify-center items-center px-5`}>
          <View style={tw`bg-white p-8 rounded-3xl items-center w-full max-w-sm shadow-2xl`}>
            <Text style={tw`text-6xl mb-4`}>🎉</Text>
            <Text style={tw`text-2xl font-extrabold text-gray-800 mb-3 text-center`}>Siparişiniz Alındı!</Text>
            <Text style={tw`text-gray-500 text-center text-base mb-8 leading-6`}>
              Yemekleriniz özenle hazırlanıp en kısa sürede yola çıkacaktır. Bizi tercih ettiğiniz için teşekkür ederiz!
            </Text>
            <TouchableOpacity onPress={completeOrder} style={tw`bg-[#10B981] w-full py-4 rounded-2xl items-center`}>
              <Text style={tw`text-white font-bold text-lg`}>Harika!</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}