import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  DeviceEventEmitter,
  Modal,
  ActivityIndicator,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import tw from "twrnc";
import { supabase } from "../lib/supabase";
import {
  calculatePrice,
  fetchCart,
  updateCartQuantityInDb,
  removeFromCartInDb,
  createOrderInDb,
  showToast,
} from "../lib/userData";
import UserMenu from "../components/UserMenu";

export default function Cart() {
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [loginSignal, setLoginSignal] = useState(0);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user?.id) {
        fetchCart(session.user.id).then((list) => {
          setCartItems(list);
          setLoading(false);
        });
      } else {
        setCartItems([]);
        setLoading(false);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
        if (newSession?.user?.id) {
          fetchCart(newSession.user.id).then(setCartItems);
        } else {
          setCartItems([]);
        }
      },
    );

    const cartListener = DeviceEventEmitter.addListener(
      "cartUpdated",
      setCartItems,
    );

    return () => {
      cartListener.remove();
      authListener.subscription.unsubscribe();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (session?.user?.id) {
        fetchCart(session.user.id).then(setCartItems);
      }
    }, [session?.user?.id]),
  );

  const changeQuantity = async (productId: number, newAdet: number) => {
    if (!session?.user?.id) return;
    const updated = await updateCartQuantityInDb(
      session.user.id,
      productId,
      newAdet,
    );
    setCartItems(updated);
  };

  const removeItem = async (productId: number) => {
    if (!session?.user?.id) return;
    const updated = await removeFromCartInDb(session.user.id, productId);
    setCartItems(updated);
    showToast("Ürün sepetten çıkarıldı", "info");
  };

  const totalPrice = cartItems.reduce(
    (sum: number, item: any) =>
      sum + calculatePrice(item.id) * (item.adet || 1),
    0,
  );

  const handleOrderPress = async () => {
    if (!session?.user?.id || cartItems.length === 0 || submitting) return;
    setSubmitting(true);
    const { error } = await createOrderInDb(
      session.user.id,
      cartItems,
      totalPrice,
    );
    setSubmitting(false);

    if (error) {
      showToast("Sipariş kaydedilemedi: " + error, "error");
      return;
    }

    setCartItems([]);
    setShowSuccessModal(true);
  };

  const closeAndGoHome = () => {
    setShowSuccessModal(false);
    router.push("/");
  };

  const goDetail = async (item: any) => {
    await AsyncStorage.setItem("selected_product", JSON.stringify(item));
    await AsyncStorage.setItem("return_to", "/cart");
    router.push("/product-detail");
  };

  return (
    <View style={tw`flex-1 bg-white pt-12`}>
      <View
        style={tw`flex-row justify-between items-center px-5 pb-3 mb-4 border-b border-gray-100`}
      >
        <View>
          <Text style={tw`text-2xl font-extrabold text-gray-900`}>Sepet</Text>
          {session && cartItems.length > 0 && (
            <Text style={tw`text-xs text-gray-400 font-medium`}>
              {cartItems.length} çeşit ürün
            </Text>
          )}
        </View>
        <UserMenu openLoginSignal={loginSignal} hideLoginButton />
      </View>

      {!session ? (
        <View style={tw`flex-1 items-center justify-center px-6`}>
          <View
            style={tw`w-20 h-20 rounded-full bg-orange-50 items-center justify-center mb-4`}
          >
            <Ionicons name="lock-closed-outline" size={36} color="#D25E38" />
          </View>
          <Text
            style={tw`text-gray-600 text-base text-center font-medium mb-5`}
          >
            Sepetinizi görmek ve sipariş vermek için giriş yapın.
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
          <ActivityIndicator size="large" color="#D25E38" style={tw`mb-3`} />
          <Text style={tw`text-gray-500 text-sm font-medium`}>
            Yükleniyor...
          </Text>
        </View>
      ) : cartItems.length === 0 ? (
        <View style={tw`flex-1 items-center justify-center px-6`}>
          <View
            style={tw`w-20 h-20 rounded-full bg-orange-50 items-center justify-center mb-4`}
          >
            <Ionicons name="bag-handle-outline" size={38} color="#D25E38" />
          </View>
          <Text style={tw`text-gray-800 text-lg font-bold mb-1`}>
            Sepetiniz şu an boş
          </Text>
          <Text style={tw`text-gray-500 text-sm text-center mb-6`}>
            Menüdeki lezzetleri keşfedip sepetine ekleyebilirsin.
          </Text>
          <TouchableOpacity
            onPress={() => router.push("/product")}
            style={tw`bg-[#D25E38] px-7 py-3.5 rounded-xl flex-row items-center gap-2`}
          >
            <Ionicons name="restaurant-outline" size={18} color="#FFFFFF" />
            <Text style={tw`text-white font-bold text-base`}>
              Lezzetleri Keşfet
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          style={tw`flex-1 px-5`}
          contentContainerStyle={tw`pb-28`}
        >
          {cartItems.map((item: any) => {
            const adet = item.adet || 1;
            const unitPrice = calculatePrice(item.id);
            return (
              <View
                key={item.id}
                style={tw`flex-row bg-gray-50 p-3 rounded-2xl mb-4 border border-gray-100 items-center`}
              >
                <TouchableOpacity onPress={() => goDetail(item)}>
                  <Image
                    source={{ uri: item.image }}
                    style={tw`w-20 h-20 rounded-xl mr-4`}
                  />
                </TouchableOpacity>

                <View style={tw`flex-1`}>
                  <TouchableOpacity onPress={() => goDetail(item)}>
                    <Text
                      style={tw`font-bold text-gray-800 text-base mb-1`}
                      numberOfLines={1}
                    >
                      {item.isim}
                    </Text>
                  </TouchableOpacity>
                  <Text
                    style={tw`text-[#D25E38] font-extrabold text-base mb-2`}
                  >
                    {unitPrice * adet} ₺
                  </Text>

                  <View style={tw`flex-row items-center`}>
                    <TouchableOpacity
                      onPress={() => changeQuantity(item.id, adet - 1)}
                      style={tw`bg-white border border-gray-200 w-7 h-7 rounded-lg items-center justify-center`}
                    >
                      <Text style={tw`font-bold text-gray-700`}>-</Text>
                    </TouchableOpacity>
                    <Text style={tw`mx-3 font-bold text-gray-800`}>{adet}</Text>
                    <TouchableOpacity
                      onPress={() => changeQuantity(item.id, adet + 1)}
                      style={tw`bg-white border border-gray-200 w-7 h-7 rounded-lg items-center justify-center`}
                    >
                      <Text style={tw`font-bold text-gray-700`}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => removeItem(item.id)}
                  style={tw`w-9 h-9 bg-red-50 border border-red-100 rounded-full items-center justify-center ml-2`}
                >
                  <Ionicons name="trash-outline" size={18} color="#EF4444" />
                </TouchableOpacity>
              </View>
            );
          })}

          <View
            style={tw`bg-gray-50 border border-gray-100 rounded-2xl p-4 mt-2`}
          >
            <Text
              style={tw`text-base font-extrabold text-gray-900 pb-3 mb-3 border-b border-gray-200`}
            >
              Sipariş Özeti
            </Text>

            <View style={tw`flex-row justify-between mb-2`}>
              <Text style={tw`text-sm text-gray-500`}>Ürün Adedi</Text>
              <Text style={tw`text-sm font-semibold text-gray-800`}>
                {cartItems.reduce(
                  (sum: number, item: any) => sum + (item.adet || 1),
                  0,
                )}{" "}
                adet
              </Text>
            </View>

            <View style={tw`flex-row justify-between mb-2`}>
              <Text style={tw`text-sm text-gray-500`}>Ara Toplam</Text>
              <Text style={tw`text-sm font-semibold text-gray-800`}>
                {totalPrice} ₺
              </Text>
            </View>

            <View
              style={tw`flex-row justify-between pb-3 mb-3 border-b border-gray-200`}
            >
              <Text style={tw`text-sm text-gray-500`}>Teslimat</Text>
              <Text style={tw`text-sm font-bold text-emerald-600`}>
                Ücretsiz
              </Text>
            </View>

            <View style={tw`flex-row justify-between items-center mb-4`}>
              <Text style={tw`text-lg font-bold text-gray-900`}>Toplam</Text>
              <Text style={tw`text-xl font-extrabold text-[#D25E38]`}>
                {totalPrice} ₺
              </Text>
            </View>

            <TouchableOpacity
              onPress={handleOrderPress}
              disabled={submitting}
              style={tw`bg-[#D25E38] py-4 rounded-xl items-center ${submitting ? "opacity-60" : ""}`}
            >
              <Text style={tw`text-white font-bold text-lg`}>
                {submitting ? "Sipariş Kaydediliyor..." : "Siparişi Tamamla"}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      <Modal
        visible={showSuccessModal}
        transparent
        animationType="fade"
        onRequestClose={closeAndGoHome}
      >
        <View style={tw`flex-1 bg-black/60 justify-center items-center px-5`}>
          <View
            style={tw`bg-white p-8 rounded-3xl items-center w-full max-w-sm shadow-2xl`}
          >
            <View
              style={tw`w-20 h-20 rounded-full bg-emerald-50 items-center justify-center mb-4`}
            >
              <Ionicons name="checkmark-circle" size={48} color="#10B981" />
            </View>
            <Text
              style={tw`text-2xl font-extrabold text-gray-800 mb-3 text-center`}
            >
              Siparişiniz Alındı!
            </Text>
            <Text
              style={tw`text-gray-500 text-center text-base mb-8 leading-6`}
            >
              Siparişiniz kaydedildi. Geçmiş siparişlerinizi sağ üstteki profil
              ikonundan takip edebilirsiniz.
            </Text>
            <TouchableOpacity
              onPress={closeAndGoHome}
              style={tw`bg-[#10B981] w-full py-4 rounded-2xl items-center`}
            >
              <Text style={tw`text-white font-bold text-lg`}>Harika!</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
