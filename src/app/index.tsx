import React, { useState, useEffect, useRef } from "react";
import {
  Text,
  View,
  TextInput,
  ScrollView,
  Image,
  TouchableOpacity,
  DeviceEventEmitter,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import tw from "twrnc";
import { supabase } from "../lib/supabase";
import {
  calculatePrice,
  fetchFavorites,
  toggleFavoriteInDb,
  fetchCart,
} from "../lib/userData";
import UserMenu from "../components/UserMenu";
import CartButton from "../components/CartButton";
import { Ionicons } from "@expo/vector-icons";

type Product = {
  id: number;
  isim: string;
  image: string;
  rating: number;
  review_count: number;
  prep_time_minutes: number;
  cook_time_minutes?: number;
  servings?: number;
  calories_per_serving: number;
  difficulty?: string;
  ingredients?: any;
  instructions?: any;
};

export default function App() {
  const router = useRouter();

  const [session, setSession] = useState<any>(null);
  const [search, setSearch] = useState("");
  const scrollRef = useRef<any>(null);
  const [featured, setFeatured] = useState<Product[]>([]);
  const [allItems, setAllItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cart, setCart] = useState<any[]>([]);
  const [favorites, setFavorites] = useState<any[]>([]);
  const [loginSignal, setLoginSignal] = useState(0);

  useEffect(() => {
    fetchProducts();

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

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
        syncUserData(newSession?.user?.id);
      },
    );

    const cSub = DeviceEventEmitter.addListener("cartUpdated", setCart);
    const fSub = DeviceEventEmitter.addListener(
      "favoritesUpdated",
      setFavorites,
    );

    return () => {
      cSub.remove();
      fSub.remove();
      authListener.subscription.unsubscribe();
    };
  }, []);

  async function fetchProducts() {
    const { data } = await supabase.from("product2").select("*");
    if (data?.length) {
      const shuf = [...data].sort(() => 0.5 - Math.random());
      setFeatured(shuf.slice(0, 5));
      setAllItems(shuf.slice(5));
    }
    setLoading(false);
  }

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchProducts();
    if (session?.user?.id) {
      const [favs, crt] = await Promise.all([
        fetchFavorites(session.user.id),
        fetchCart(session.user.id),
      ]);
      setFavorites(favs);
      setCart(crt);
    }
    setRefreshing(false);
  };

  const getTotalTime = (item: Product) =>
    (item.prep_time_minutes ?? 0) + (item.cook_time_minutes ?? 0);

  const results =
    search === ""
      ? []
      : [...featured, ...allItems].filter((i) =>
          i.isim.toLowerCase().includes(search.toLowerCase()),
        );
  const todaysMenu = allItems.slice(0, 6);

  const toggleFav = async (item: Product) => {
    if (!session?.user?.id) {
      setLoginSignal((n) => n + 1);
      return;
    }
    const updated = await toggleFavoriteInDb(session.user.id, item, favorites);
    setFavorites(updated);
  };

  const goDetail = async (item: Product) => {
    await AsyncStorage.setItem("selected_product", JSON.stringify(item));
    await AsyncStorage.setItem("return_to", "/");
    router.push("/product-detail");
  };

  const renderCard = (item: Product) => (
    <View
      key={item.id}
      style={tw`w-[48%] bg-white rounded-2xl p-3 mb-4 shadow-sm border border-gray-100 relative`}
    >
      <TouchableOpacity onPress={() => goDetail(item)} activeOpacity={0.9}>
        <Image
          source={{ uri: item.image }}
          style={tw`w-full h-28 rounded-xl mb-3`}
        />
      </TouchableOpacity>

      {session && (
        <TouchableOpacity
          onPress={() => toggleFav(item)}
          style={tw`absolute top-4 right-4 bg-white/80 p-1.5 rounded-full z-20`}
        >
          <Ionicons
            name={
              favorites.some((f) => f.id === item.id)
                ? "heart"
                : "heart-outline"
            }
            size={18}
            color={
              favorites.some((f) => f.id === item.id) ? "#EF4444" : "#6B7280"
            }
          />
        </TouchableOpacity>
      )}

      <TouchableOpacity onPress={() => goDetail(item)}>
        <Text style={tw`font-bold text-gray-800 mb-1.5`} numberOfLines={1}>
          {item.isim}
        </Text>
      </TouchableOpacity>

      <View style={tw`flex-row flex-wrap items-center gap-1 mb-2.5`}>
        <View
          style={tw`flex-row items-center gap-0.5 bg-yellow-100 px-1.5 py-0.5 rounded-md`}
        >
          <Ionicons name="star" size={10} color="#CA8A04" />
          <Text style={tw`text-[10px] text-yellow-700 font-bold`}>
            {item.rating}
          </Text>
        </View>
        <View
          style={tw`flex-row items-center gap-0.5 bg-gray-100 px-1.5 py-0.5 rounded-md`}
        >
          <Ionicons name="time-outline" size={10} color="#4B5563" />
          <Text style={tw`text-[10px] text-gray-600 font-medium`}>
            {getTotalTime(item)} dk
          </Text>
        </View>
        {item.servings ? (
          <View
            style={tw`flex-row items-center gap-0.5 bg-gray-100 px-1.5 py-0.5 rounded-md`}
          >
            <Ionicons name="people-outline" size={10} color="#4B5563" />
            <Text style={tw`text-[10px] text-gray-600 font-medium`}>
              {item.servings} Kişilik
            </Text>
          </View>
        ) : null}
        <View
          style={tw`flex-row items-center gap-0.5 bg-gray-100 px-1.5 py-0.5 rounded-md`}
        >
          <Ionicons name="flame-outline" size={10} color="#EA580C" />
          <Text style={tw`text-[10px] text-gray-600 font-medium`}>
            {item.calories_per_serving} kcal
          </Text>
        </View>
      </View>

      <View style={tw`flex-row justify-between items-center mt-auto`}>
        <Text style={tw`font-extrabold text-[#D25E38] text-base`}>
          {calculatePrice(item.id)} ₺
        </Text>
        <CartButton
          item={item}
          cart={cart}
          session={session}
          onRequireLogin={() => setLoginSignal((n) => n + 1)}
          size="sm"
        />
      </View>
    </View>
  );

  return (
    <View style={tw`flex-1 bg-[#F9FAFB]`}>
      <StatusBar style="dark" />
      <View
        style={tw`pt-14 pb-4 px-5 bg-white flex-row justify-between items-center shadow-sm z-10`}
      >
        <TouchableOpacity onPress={() => setSearch("")}>
          <View style={tw`flex-row items-center gap-2.5`}>
            <View
              style={tw`w-9 h-9 rounded-xl bg-[#D25E38] items-center justify-center`}
            >
              <Ionicons name="restaurant" size={18} color="#FFFFFF" />
            </View>
            <View>
              <Text style={tw`text-xl font-extrabold text-gray-900`}>
                Gusto<Text style={tw`text-[#D25E38]`}>Food</Text>
              </Text>
              <Text style={tw`text-[11px] text-gray-400 font-medium`}>
                Taze lezzetler kapında
              </Text>
            </View>
          </View>
        </TouchableOpacity>
        <UserMenu openLoginSignal={loginSignal} />
      </View>

      <ScrollView
        style={tw`flex-1`}
        contentContainerStyle={tw`pb-28`}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={["#D25E38"]}
            tintColor="#D25E38"
          />
        }
      >
        <View style={tw`px-5 mt-3`}>
          <View
            style={tw`flex-row items-center bg-gray-100 rounded-xl px-3 py-2.5`}
          >
            <Ionicons
              name="search-outline"
              size={20}
              color="#9CA3AF"
              style={tw`mr-2`}
            />
            <TextInput
              style={tw`flex-1 text-base text-gray-800 font-medium`}
              placeholder="Yemek ara..."
              placeholderTextColor="#9CA3AF"
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch("")}>
                <Ionicons name="close-circle" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {loading ? (
          <View style={tw`py-24 items-center justify-center`}>
            <ActivityIndicator size="large" color="#D25E38" style={tw`mb-3`} />
            <Text style={tw`text-gray-500 text-sm font-medium`}>
              Lezzetler yükleniyor...
            </Text>
          </View>
        ) : search.length > 0 ? (
          <View style={tw`mt-6 px-5`}>
            <Text style={tw`text-xl font-bold text-gray-800 mb-4`}>
              Arama Sonuçları ({results.length})
            </Text>
            <View style={tw`flex-row flex-wrap justify-between`}>
              {results.length > 0 ? (
                results.map(renderCard)
              ) : (
                <Text style={tw`text-gray-500`}>Yemek bulunamadı.</Text>
              )}
            </View>
          </View>
        ) : (
          <View>
            <Text style={tw`px-5 mt-4 text-xl font-bold text-gray-800 mb-3`}>
              Öne Çıkanlar
            </Text>

            <ScrollView
              ref={scrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 20 }}
            >
              {featured.map((item) => (
                <View
                  key={item.id}
                  style={tw`w-72 bg-white rounded-2xl mb-2 mr-4 shadow-sm border border-gray-100 overflow-hidden relative`}
                >
                  <TouchableOpacity onPress={() => goDetail(item)}>
                    <Image
                      source={{ uri: item.image }}
                      style={tw`w-full h-40`}
                    />
                  </TouchableOpacity>

                  {session && (
                    <TouchableOpacity
                      onPress={() => toggleFav(item)}
                      style={tw`absolute top-3 right-3 bg-white/80 p-2 rounded-full z-20`}
                    >
                      <Ionicons
                        name={
                          favorites.some((f) => f.id === item.id)
                            ? "heart"
                            : "heart-outline"
                        }
                        size={18}
                        color={
                          favorites.some((f) => f.id === item.id)
                            ? "#EF4444"
                            : "#6B7280"
                        }
                      />
                    </TouchableOpacity>
                  )}

                  <View style={tw`p-4`}>
                    <TouchableOpacity onPress={() => goDetail(item)}>
                      <Text
                        style={tw`font-bold text-gray-800 text-lg mb-2`}
                        numberOfLines={1}
                      >
                        {item.isim}
                      </Text>
                    </TouchableOpacity>

                    <View
                      style={tw`flex-row flex-wrap items-center gap-1.5 mb-3`}
                    >
                      <View
                        style={tw`flex-row items-center gap-1 bg-yellow-100 px-2 py-1 rounded-md`}
                      >
                        <Ionicons name="star" size={12} color="#CA8A04" />
                        <Text style={tw`text-xs text-yellow-700 font-bold`}>
                          {item.rating}
                        </Text>
                      </View>
                      <View
                        style={tw`flex-row items-center gap-1 bg-gray-100 px-2 py-1 rounded-md`}
                      >
                        <Ionicons
                          name="time-outline"
                          size={12}
                          color="#4B5563"
                        />
                        <Text style={tw`text-xs text-gray-600 font-medium`}>
                          {getTotalTime(item)} dk
                        </Text>
                      </View>
                      {item.servings ? (
                        <View
                          style={tw`flex-row items-center gap-1 bg-gray-100 px-2 py-1 rounded-md`}
                        >
                          <Ionicons
                            name="people-outline"
                            size={12}
                            color="#4B5563"
                          />
                          <Text style={tw`text-xs text-gray-600 font-medium`}>
                            {item.servings} Kişilik
                          </Text>
                        </View>
                      ) : null}
                      <View
                        style={tw`flex-row items-center gap-1 bg-gray-100 px-2 py-1 rounded-md`}
                      >
                        <Ionicons
                          name="flame-outline"
                          size={12}
                          color="#EA580C"
                        />
                        <Text style={tw`text-xs text-gray-600 font-medium`}>
                          {item.calories_per_serving} kcal
                        </Text>
                      </View>
                    </View>

                    <View style={tw`flex-row justify-between items-center`}>
                      <Text style={tw`font-extrabold text-[#D25E38] text-lg`}>
                        {calculatePrice(item.id)} ₺
                      </Text>
                      <CartButton
                        item={item}
                        cart={cart}
                        session={session}
                        onRequireLogin={() => setLoginSignal((n) => n + 1)}
                        size="md"
                      />
                    </View>
                  </View>
                </View>
              ))}
            </ScrollView>
            <Text style={tw`px-5 mt-6 text-xl font-bold text-gray-800 mb-4`}>
              Günün Menüsü
            </Text>
            <View style={tw`px-5 flex-row flex-wrap justify-between`}>
              {todaysMenu.map(renderCard)}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}