import { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Text,
  View,
  Image,
  TouchableOpacity,
  DeviceEventEmitter,
  TextInput,
  Modal,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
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

type ProductItem = {
  id: number;
  isim: string;
  image: string;
  ingredients: any;
  instructions: any;
  prep_time_minutes: number;
  cook_time_minutes: number;
  servings: number;
  difficulty: string;
  cuisine: string;
  calories_per_serving: number;
  rating: number;
  review_count: number;
  meal_type: any;
  tags: any;
};

type FilterState = {
  difficulty: string;
  cuisine: string;
  servings: string;
  mealType: string;
  prepRange: string;
  cookRange: string;
  calorieRange: string;
  priceRange: string;
  sortBy: string;
};

const INITIAL_FILTERS: FilterState = {
  difficulty: "",
  cuisine: "",
  servings: "",
  mealType: "",
  prepRange: "",
  cookRange: "",
  calorieRange: "",
  priceRange: "",
  sortBy: "default",
};

const PREP_RANGES = [
  { label: "0-15 dk", value: "0-15" },
  { label: "16-30 dk", value: "16-30" },
  { label: "31+ dk", value: "31+" },
];

const COOK_RANGES = [
  { label: "0-15 dk", value: "0-15" },
  { label: "16-30 dk", value: "16-30" },
  { label: "31+ dk", value: "31+" },
];

const CALORIE_RANGES = [
  { label: "250 ve altı", value: "0-250" },
  { label: "251-400 kcal", value: "251-400" },
  { label: "401+ kcal", value: "401+" },
];

const PRICE_RANGES = [
  { label: "110 TL ve altı", value: "0-110" },
  { label: "111-140 TL", value: "111-140" },
  { label: "141+ TL", value: "141+" },
];

const SORT_OPTIONS = [
  { label: "Varsayılan", value: "default" },
  { label: "İsim (A-Z)", value: "name_asc" },
  { label: "İsim (Z-A)", value: "name_desc" },
  { label: "Puan (Yüksek)", value: "rating_desc" },
  { label: "Fiyat (Artan)", value: "price_asc" },
  { label: "Fiyat (Azalan)", value: "price_desc" },
  { label: "Hazırlık Süresi", value: "prep_asc" },
  { label: "Pişirme Süresi", value: "cook_asc" },
  { label: "Kalori (Azdan Çoğa)", value: "calories_asc" },
];

function parseStringArray(value: any): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function matchesRange(val: number, range: string): boolean {
  if (!range) return true;
  if (range.endsWith("+")) {
    const min = Number(range.replace("+", ""));
    return val >= min;
  }
  const [min, max] = range.split("-").map(Number);
  return val >= min && val <= max;
}

export default function Product() {
  const router = useRouter();

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [appliedFilters, setAppliedFilters] =
    useState<FilterState>(INITIAL_FILTERS);
  const [draftFilters, setDraftFilters] =
    useState<FilterState>(INITIAL_FILTERS);
  const [showFilterModal, setShowFilterModal] = useState(false);

  const [session, setSession] = useState<any>(null);
  const [cart, setCart] = useState<any[]>([]);
  const [favorites, setFavorites] = useState<any[]>([]);
  const [loginSignal, setLoginSignal] = useState(0);

  useEffect(() => {
    getProducts();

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

    const cartListener = DeviceEventEmitter.addListener("cartUpdated", setCart);
    const favListener = DeviceEventEmitter.addListener(
      "favoritesUpdated",
      setFavorites,
    );

    return () => {
      cartListener.remove();
      favListener.remove();
      authListener.subscription.unsubscribe();
    };
  }, []);

  async function getProducts() {
    const { data, error } = await supabase.from("product2").select("*");
    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }
    setError(null);
    setProducts(data ?? []);
    setLoading(false);
  }

  const onRefresh = async () => {
    setRefreshing(true);
    await getProducts();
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

  const dynamicOptions = useMemo(() => {
    const difficulties = Array.from(
      new Set(products.map((p) => p.difficulty).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, "tr"));

    const cuisines = Array.from(
      new Set(products.map((p) => p.cuisine).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, "tr"));

    const servings = Array.from(
      new Set(
        products
          .map((p) => p.servings)
          .filter((v) => v !== null && v !== undefined),
      ),
    ).sort((a, b) => a - b);

    const mealTypes = Array.from(
      new Set(products.flatMap((p) => parseStringArray(p.meal_type))),
    ).sort((a, b) => a.localeCompare(b, "tr"));

    return { difficulties, cuisines, servings, mealTypes };
  }, [products]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (appliedFilters.difficulty) count++;
    if (appliedFilters.cuisine) count++;
    if (appliedFilters.servings) count++;
    if (appliedFilters.mealType) count++;
    if (appliedFilters.prepRange) count++;
    if (appliedFilters.cookRange) count++;
    if (appliedFilters.calorieRange) count++;
    if (appliedFilters.priceRange) count++;
    if (appliedFilters.sortBy !== "default") count++;
    return count;
  }, [appliedFilters]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    const filtered = products.filter((item) => {
      if (query && !item.isim.toLowerCase().includes(query)) return false;

      if (
        appliedFilters.difficulty &&
        item.difficulty !== appliedFilters.difficulty
      )
        return false;
      if (appliedFilters.cuisine && item.cuisine !== appliedFilters.cuisine)
        return false;
      if (
        appliedFilters.servings &&
        String(item.servings) !== appliedFilters.servings
      )
        return false;

      if (appliedFilters.mealType) {
        const meals = parseStringArray(item.meal_type);
        if (!meals.includes(appliedFilters.mealType)) return false;
      }

      if (!matchesRange(item.prep_time_minutes ?? 0, appliedFilters.prepRange))
        return false;
      if (!matchesRange(item.cook_time_minutes ?? 0, appliedFilters.cookRange))
        return false;
      if (
        !matchesRange(
          item.calories_per_serving ?? 0,
          appliedFilters.calorieRange,
        )
      )
        return false;
      if (!matchesRange(calculatePrice(item.id), appliedFilters.priceRange))
        return false;

      return true;
    });

    const sorted = [...filtered];
    switch (appliedFilters.sortBy) {
      case "name_asc":
        sorted.sort((a, b) => a.isim.localeCompare(b.isim, "tr"));
        break;
      case "name_desc":
        sorted.sort((a, b) => b.isim.localeCompare(a.isim, "tr"));
        break;
      case "rating_desc":
        sorted.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
        break;
      case "price_asc":
        sorted.sort((a, b) => calculatePrice(a.id) - calculatePrice(b.id));
        break;
      case "price_desc":
        sorted.sort((a, b) => calculatePrice(b.id) - calculatePrice(a.id));
        break;
      case "prep_asc":
        sorted.sort(
          (a, b) => (a.prep_time_minutes ?? 0) - (b.prep_time_minutes ?? 0),
        );
        break;
      case "cook_asc":
        sorted.sort(
          (a, b) => (a.cook_time_minutes ?? 0) - (b.cook_time_minutes ?? 0),
        );
        break;
      case "calories_asc":
        sorted.sort(
          (a, b) =>
            (a.calories_per_serving ?? 0) - (b.calories_per_serving ?? 0),
        );
        break;
      default:
        break;
    }

    return sorted;
  }, [products, search, appliedFilters]);

  const openFilterModal = () => {
    setDraftFilters(appliedFilters);
    setShowFilterModal(true);
  };

  const applyFilters = () => {
    setAppliedFilters(draftFilters);
    setShowFilterModal(false);
  };

  const resetFilters = () => {
    setDraftFilters(INITIAL_FILTERS);
    setAppliedFilters(INITIAL_FILTERS);
    setShowFilterModal(false);
  };

  const toggleDraftValue = (key: keyof FilterState, value: string) => {
    setDraftFilters((prev) => ({
      ...prev,
      [key]: prev[key] === value ? "" : value,
    }));
  };

  const toggleFavorite = async (item: ProductItem) => {
    if (!session?.user?.id) {
      setLoginSignal((n) => n + 1);
      return;
    }
    const updated = await toggleFavoriteInDb(session.user.id, item, favorites);
    setFavorites(updated);
  };

  const goToDetail = async (item: ProductItem) => {
    await AsyncStorage.setItem("selected_product", JSON.stringify(item));
    await AsyncStorage.setItem("return_to", "/product");
    router.push("/product-detail");
  };

  const renderChip = (
    label: string,
    selected: boolean,
    onPress: () => void,
  ) => (
    <TouchableOpacity
      key={label}
      onPress={onPress}
      style={tw`px-3.5 py-2 rounded-xl border mr-2 mb-2 ${
        selected
          ? "bg-[#D25E38] border-[#D25E38]"
          : "bg-gray-50 border-gray-200"
      }`}
    >
      <Text
        numberOfLines={1}
        style={tw`text-xs font-semibold ${selected ? "text-white" : "text-gray-700"}`}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );

  if (error) {
    return (
      <View style={tw`flex-1 items-center justify-center bg-white`}>
        <Text style={tw`text-red-500 font-bold`}>Hata: {error}</Text>
      </View>
    );
  }

  return (
    <View style={tw`flex-1 bg-white pt-12`}>
      <View style={tw`flex-row justify-between items-center mb-2 px-5`}>
        <View>
          <Text style={tw`text-2xl font-extrabold text-gray-900`}>Keşfet</Text>
          <Text style={tw`text-xs text-gray-400 font-medium`}>
            {loading
              ? "Yükleniyor..."
              : `${filteredProducts.length} lezzet listeleniyor`}
          </Text>
        </View>
        <UserMenu openLoginSignal={loginSignal} />
      </View>

      <View style={tw`px-4 mb-3 flex-row items-center gap-2`}>
        <View
          style={tw`flex-1 flex-row items-center bg-gray-100 rounded-xl px-3 py-2.5`}
        >
          <Ionicons
            name="search-outline"
            size={20}
            color="#9CA3AF"
            style={tw`mr-2`}
          />
          <TextInput
            style={tw`flex-1 text-sm text-gray-800 font-medium p-0`}
            placeholder="Yemek ara..."
            placeholderTextColor="#9CA3AF"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")} style={tw`p-0.5`}>
              <Ionicons name="close-circle" size={18} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          onPress={openFilterModal}
          style={tw`flex-row items-center px-3.5 py-2.5 rounded-xl border ${
            activeFilterCount > 0
              ? "bg-[#D25E38] border-[#D25E38]"
              : "bg-white border-gray-200"
          }`}
        >
          <Ionicons
            name="options-outline"
            size={16}
            color={activeFilterCount > 0 ? "#FFFFFF" : "#374151"}
            style={tw`mr-1.5`}
          />
          <Text
            style={tw`text-sm font-bold ${activeFilterCount > 0 ? "text-white" : "text-gray-700"}`}
          >
            Filtrele
          </Text>
          {activeFilterCount > 0 && (
            <View style={tw`ml-1.5 bg-white px-1.5 py-0.5 rounded-full`}>
              <Text style={tw`text-[#D25E38] text-[10px] font-extrabold`}>
                {activeFilterCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {activeFilterCount > 0 && (
        <View style={tw`px-4 mb-2 flex-row justify-end`}>
          <TouchableOpacity onPress={resetFilters}>
            <Text style={tw`text-xs text-[#D25E38] font-bold`}>
              Filtreleri Temizle
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {loading ? (
        <View style={tw`flex-1 items-center justify-center`}>
          <ActivityIndicator size="large" color="#D25E38" style={tw`mb-3`} />
          <Text style={tw`text-gray-500 text-sm font-medium`}>
            Menü yükleniyor...
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item.id.toString()}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={tw`px-4 pb-28`}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={["#D25E38"]}
              tintColor="#D25E38"
            />
          }
          ListEmptyComponent={
            <View style={tw`items-center justify-center py-12`}>
              <View
                style={tw`w-20 h-20 rounded-full bg-gray-100 items-center justify-center mb-4`}
              >
                <Ionicons name="restaurant-outline" size={36} color="#9CA3AF" />
              </View>
              <Text style={tw`text-gray-500 text-sm font-medium mb-2`}>
                Eşleşen yemek bulunamadı.
              </Text>
              {activeFilterCount > 0 && (
                <TouchableOpacity
                  onPress={resetFilters}
                  style={tw`bg-[#D25E38]/10 px-4 py-2 rounded-xl`}
                >
                  <Text style={tw`text-[#D25E38] font-bold text-xs`}>
                    Filtreleri Sıfırla
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          }
          renderItem={({ item }) => {
            const totalTime =
              (item.prep_time_minutes ?? 0) + (item.cook_time_minutes ?? 0);
            const isFav = favorites.some((fav: any) => fav.id === item.id);
            return (
              <View
                style={tw`mb-5 bg-white rounded-2xl border border-gray-200 shadow-md overflow-hidden relative`}
              >
                <TouchableOpacity
                  onPress={() => goToDetail(item)}
                  activeOpacity={0.9}
                >
                  <Image
                    source={{ uri: item.image }}
                    style={tw`w-full h-48`}
                    resizeMode="cover"
                  />
                </TouchableOpacity>

                {session && (
                  <TouchableOpacity
                    onPress={() => toggleFavorite(item)}
                    style={tw`absolute top-3 right-3 bg-white/80 p-2 rounded-full z-20`}
                  >
                    <Ionicons
                      name={isFav ? "heart" : "heart-outline"}
                      size={18}
                      color={isFav ? "#EF4444" : "#9CA3AF"}
                    />
                  </TouchableOpacity>
                )}

                <View style={tw`p-4`}>
                  <TouchableOpacity onPress={() => goToDetail(item)}>
                    <Text style={tw`text-xl text-gray-800 font-bold mb-2`}>
                      {item.isim}
                    </Text>
                  </TouchableOpacity>

                  <View style={tw`flex-row flex-wrap items-center gap-1.5 mb-4`}>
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
                      <Ionicons name="time-outline" size={12} color="#4B5563" />
                      <Text style={tw`text-xs text-gray-600 font-medium`}>
                        {totalTime} dk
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
                    {item.difficulty ? (
                      <View
                        style={tw`flex-row items-center gap-1 bg-gray-100 px-2 py-1 rounded-md`}
                      >
                        <Ionicons
                          name="speedometer-outline"
                          size={12}
                          color="#4B5563"
                        />
                        <Text style={tw`text-xs text-gray-600 font-medium`}>
                          {item.difficulty}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={tw`flex-row justify-between items-center`}>
                    <Text style={tw`font-extrabold text-[#D25E38] text-xl`}>
                      {calculatePrice(item.id)} ₺
                    </Text>
                    <CartButton
                      item={item}
                      cart={cart}
                      session={session}
                      onRequireLogin={() => setLoginSignal((n) => n + 1)}
                      size="md"
                      label="Sepete Ekle"
                    />
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}

      <Modal
        visible={showFilterModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowFilterModal(false)}
      >
        <View style={tw`flex-1 justify-end bg-black/50`}>
          <View style={tw`bg-white rounded-t-3xl max-h-[85%] overflow-hidden`}>
            <View
              style={tw`flex-row justify-between items-center px-5 py-4 border-b border-gray-100`}
            >
              <Text style={tw`text-xl font-bold text-gray-800`}>
                Filtrele & Sırala
              </Text>
              <TouchableOpacity
                onPress={() => setShowFilterModal(false)}
                style={tw`p-1`}
              >
                <Ionicons name="close" size={22} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={tw`px-5 pt-4`}
              contentContainerStyle={tw`pb-6`}
              showsVerticalScrollIndicator={false}
            >
              <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>
                Sıralama
              </Text>
              <View style={tw`flex-row flex-wrap mb-4`}>
                {SORT_OPTIONS.map((opt) =>
                  renderChip(opt.label, draftFilters.sortBy === opt.value, () =>
                    setDraftFilters((prev) => ({ ...prev, sortBy: opt.value })),
                  ),
                )}
              </View>

              {dynamicOptions.difficulties.length > 0 && (
                <>
                  <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>
                    Zorluk
                  </Text>
                  <View style={tw`flex-row flex-wrap mb-4`}>
                    {dynamicOptions.difficulties.map((diff) =>
                      renderChip(diff, draftFilters.difficulty === diff, () =>
                        toggleDraftValue("difficulty", diff),
                      ),
                    )}
                  </View>
                </>
              )}

              {dynamicOptions.cuisines.length > 0 && (
                <>
                  <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>
                    Mutfak
                  </Text>
                  <View style={tw`flex-row flex-wrap mb-4`}>
                    {dynamicOptions.cuisines.map((cui) =>
                      renderChip(cui, draftFilters.cuisine === cui, () =>
                        toggleDraftValue("cuisine", cui),
                      ),
                    )}
                  </View>
                </>
              )}

              {dynamicOptions.servings.length > 0 && (
                <>
                  <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>
                    Kişi Sayısı
                  </Text>
                  <View style={tw`flex-row flex-wrap mb-4`}>
                    {dynamicOptions.servings.map((srv) =>
                      renderChip(
                        `${srv}\u00A0Kişilik`,
                        draftFilters.servings === String(srv),
                        () => toggleDraftValue("servings", String(srv)),
                      ),
                    )}
                  </View>
                </>
              )}

              {dynamicOptions.mealTypes.length > 0 && (
                <>
                  <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>
                    Öğün
                  </Text>
                  <View style={tw`flex-row flex-wrap mb-4`}>
                    {dynamicOptions.mealTypes.map((meal) =>
                      renderChip(meal, draftFilters.mealType === meal, () =>
                        toggleDraftValue("mealType", meal),
                      ),
                    )}
                  </View>
                </>
              )}

              <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>
                Hazırlık Süresi
              </Text>
              <View style={tw`flex-row flex-wrap mb-4`}>
                {PREP_RANGES.map((r) =>
                  renderChip(r.label, draftFilters.prepRange === r.value, () =>
                    toggleDraftValue("prepRange", r.value),
                  ),
                )}
              </View>

              <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>
                Pişirme Süresi
              </Text>
              <View style={tw`flex-row flex-wrap mb-4`}>
                {COOK_RANGES.map((r) =>
                  renderChip(r.label, draftFilters.cookRange === r.value, () =>
                    toggleDraftValue("cookRange", r.value),
                  ),
                )}
              </View>

              <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>
                Kalori
              </Text>
              <View style={tw`flex-row flex-wrap mb-4`}>
                {CALORIE_RANGES.map((r) =>
                  renderChip(
                    r.label,
                    draftFilters.calorieRange === r.value,
                    () => toggleDraftValue("calorieRange", r.value),
                  ),
                )}
              </View>

              <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>
                Fiyat
              </Text>
              <View style={tw`flex-row flex-wrap mb-2`}>
                {PRICE_RANGES.map((r) =>
                  renderChip(r.label, draftFilters.priceRange === r.value, () =>
                    toggleDraftValue("priceRange", r.value),
                  ),
                )}
              </View>
            </ScrollView>

            <View
              style={tw`flex-row gap-3 px-5 py-4 border-t border-gray-100 bg-white`}
            >
              <TouchableOpacity
                onPress={resetFilters}
                style={tw`flex-1 bg-gray-100 py-3.5 rounded-xl items-center`}
              >
                <Text style={tw`text-gray-700 font-bold text-base`}>
                  Temizle
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={applyFilters}
                style={tw`flex-2 bg-[#D25E38] py-3.5 rounded-xl items-center`}
              >
                <Text style={tw`text-white font-bold text-base`}>Filtrele</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}