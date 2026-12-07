import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  DeviceEventEmitter,
  ActivityIndicator,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import tw from "twrnc";
import { supabase } from "../lib/supabase";
import {
  calculatePrice,
  fetchFavorites,
  removeFavoriteInDb,
  fetchCart,
} from "../lib/userData";
import UserMenu from "../components/UserMenu";
import CartButton from "../components/CartButton";

export default function Favorites() {
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [favorites, setFavorites] = useState<any[]>([]);
  const [cart, setCart] = useState<any[]>([]);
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
        fetchCart(session.user.id).then(setCart);
      } else {
        setFavorites([]);
        setCart([]);
        setLoading(false);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
        if (newSession?.user?.id) {
          fetchFavorites(newSession.user.id).then(setFavorites);
          fetchCart(newSession.user.id).then(setCart);
        } else {
          setFavorites([]);
          setCart([]);
        }
      },
    );

    const favListener = DeviceEventEmitter.addListener(
      "favoritesUpdated",
      setFavorites,
    );
    const cartListener = DeviceEventEmitter.addListener("cartUpdated", setCart);

    return () => {
      favListener.remove();
      cartListener.remove();
      authListener.subscription.unsubscribe();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (session?.user?.id) {
        fetchFavorites(session.user.id).then(setFavorites);
        fetchCart(session.user.id).then(setCart);
      }
    }, [session?.user?.id]),
  );

  const removeFavorite = async (idToRemove: number) => {
    if (!session?.user?.id) return;
    const updated = await removeFavoriteInDb(
      session.user.id,
      idToRemove,
      favorites,
    );
    setFavorites(updated);
  };

  const goDetail = async (item: any) => {
    await AsyncStorage.setItem("selected_product", JSON.stringify(item));
    await AsyncStorage.setItem("return_to", "/favorites");
    router.push("/product-detail");
  };

  return (
    <View style={tw`flex-1 bg-white pt-12`}>
      <View
        style={tw`flex-row justify-between items-center px-5 pb-3 mb-4 border-b border-gray-100`}
      >
        <View>
          <Text style={tw`text-2xl font-extrabold text-gray-900`}>
            Favoriler
          </Text>
          {session && favorites.length > 0 && (
            <Text style={tw`text-xs text-gray-400 font-medium`}>
              {favorites.length} kayıtlı lezzet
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
          <ActivityIndicator size="large" color="#D25E38" style={tw`mb-3`} />
          <Text style={tw`text-gray-500 text-sm font-medium`}>
            Yükleniyor...
          </Text>
        </View>
      ) : favorites.length === 0 ? (
        <View style={tw`flex-1 items-center justify-center px-6`}>
          <View
            style={tw`w-20 h-20 rounded-full bg-red-50 items-center justify-center mb-4`}
          >
            <Ionicons name="heart-outline" size={38} color="#EF4444" />
          </View>
          <Text style={tw`text-gray-800 text-lg font-bold mb-1`}>
            Henüz favori yemeğin yok
          </Text>
          <Text style={tw`text-gray-500 text-sm text-center mb-6`}>
            Beğendiğin lezzetleri kalp ikonuna dokunarak buraya kaydedebilirsin.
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
          {favorites.map((item: any) => {
            const totalTime =
              (item.prep_time_minutes ?? 0) + (item.cook_time_minutes ?? 0);
            return (
              <View
                key={item.id}
                style={tw`flex-row bg-gray-50 p-3 rounded-2xl mb-4 border border-gray-100 items-center`}
              >
                <TouchableOpacity onPress={() => goDetail(item)}>
                  <Image
                    source={{ uri: item.image }}
                    style={tw`w-22 h-22 rounded-xl mr-3`}
                  />
                </TouchableOpacity>

                <View style={tw`flex-1`}>
                  <TouchableOpacity onPress={() => goDetail(item)}>
                    <Text
                      style={tw`font-bold text-gray-800 text-base mb-1.5`}
                      numberOfLines={1}
                    >
                      {item.isim}
                    </Text>
                  </TouchableOpacity>

                  <View
                    style={tw`flex-row flex-wrap items-center gap-1 mb-2.5`}
                  >
                    <View
                      style={tw`flex-row items-center gap-0.5 bg-yellow-100 px-1.5 py-0.5 rounded-md`}
                    >
                      <Ionicons name="star" size={10} color="#CA8A04" />
                      <Text style={tw`text-[10px] text-yellow-700 font-bold`}>
                        {item.rating}
                      </Text>
                    </View>
                    <View
                      style={tw`flex-row items-center gap-0.5 bg-white border border-gray-200 px-1.5 py-0.5 rounded-md`}
                    >
                      <Ionicons name="time-outline" size={10} color="#4B5563" />
                      <Text style={tw`text-[10px] text-gray-600 font-medium`}>
                        {totalTime} dk
                      </Text>
                    </View>
                    {item.servings ? (
                      <View
                        style={tw`flex-row items-center gap-0.5 bg-white border border-gray-200 px-1.5 py-0.5 rounded-md`}
                      >
                        <Ionicons
                          name="people-outline"
                          size={10}
                          color="#4B5563"
                        />
                        <Text style={tw`text-[10px] text-gray-600 font-medium`}>
                          {item.servings} Kişilik
                        </Text>
                      </View>
                    ) : null}
                    <View
                      style={tw`flex-row items-center gap-0.5 bg-white border border-gray-200 px-1.5 py-0.5 rounded-md`}
                    >
                      <Ionicons
                        name="flame-outline"
                        size={10}
                        color="#EA580C"
                      />
                      <Text style={tw`text-[10px] text-gray-600 font-medium`}>
                        {item.calories_per_serving} kcal
                      </Text>
                    </View>
                  </View>

                  <View style={tw`flex-row justify-between items-center`}>
                    <Text style={tw`text-[#D25E38] font-extrabold text-lg`}>
                      {calculatePrice(item.id)} ₺
                    </Text>
                    <View style={tw`flex-row items-center gap-2`}>
                      <TouchableOpacity
                        onPress={() => removeFavorite(item.id)}
                        style={tw`w-8 h-8 bg-red-50 border border-red-100 rounded-full items-center justify-center`}
                      >
                        <Ionicons name="heart" size={18} color="#EF4444" />
                      </TouchableOpacity>
                      <CartButton
                        item={item}
                        cart={cart}
                        session={session}
                        onRequireLogin={() => setLoginSignal((n) => n + 1)}
                        size="sm"
                      />
                    </View>
                  </View>
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}
