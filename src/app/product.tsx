import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Text,
  View,
  Image,
  TouchableOpacity,
  Alert,
  DeviceEventEmitter,
  TextInput,
  Modal,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import tw from 'twrnc';
import { supabase } from '../lib/supabase';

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
  difficulty: '',
  cuisine: '',
  servings: '',
  mealType: '',
  prepRange: '',
  cookRange: '',
  calorieRange: '',
  priceRange: '',
  sortBy: 'default',
};

const PREP_RANGES = [
  { label: '0-15 dk', value: '0-15' },
  { label: '16-30 dk', value: '16-30' },
  { label: '31+ dk', value: '31+' },
];

const COOK_RANGES = [
  { label: '0-15 dk', value: '0-15' },
  { label: '16-30 dk', value: '16-30' },
  { label: '31+ dk', value: '31+' },
];

const CALORIE_RANGES = [
  { label: '250 ve altı', value: '0-250' },
  { label: '251-400 kcal', value: '251-400' },
  { label: '401+ kcal', value: '401+' },
];

const PRICE_RANGES = [
  { label: '110 TL ve altı', value: '0-110' },
  { label: '111-140 TL', value: '111-140' },
  { label: '141+ TL', value: '141+' },
];

const SORT_OPTIONS = [
  { label: 'Varsayılan', value: 'default' },
  { label: 'İsim (A-Z)', value: 'name_asc' },
  { label: 'İsim (Z-A)', value: 'name_desc' },
  { label: 'Puan (Yüksek)', value: 'rating_desc' },
  { label: 'Fiyat (Artan)', value: 'price_asc' },
  { label: 'Fiyat (Azalan)', value: 'price_desc' },
  { label: 'Hazırlık Süresi', value: 'prep_asc' },
  { label: 'Pişirme Süresi', value: 'cook_asc' },
  { label: 'Kalori (Azdan Çoğa)', value: 'calories_asc' },
];

function getPrice(id: number) {
  return Math.floor(id * 3 + 80);
}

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

function matchesRange(val: number, range: string): boolean {
  if (!range) return true;
  if (range.endsWith('+')) {
    const min = Number(range.replace('+', ''));
    return val >= min;
  }
  const [min, max] = range.split('-').map(Number);
  return val >= min && val <= max;
}

export default function Product() {
  const router = useRouter();

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [appliedFilters, setAppliedFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [draftFilters, setDraftFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [showFilterModal, setShowFilterModal] = useState(false);

  const [session, setSession] = useState<any>(null);
  const [cart, setCart] = useState<any[]>([]);
  const [favorites, setFavorites] = useState<any[]>([]);

  const [showLogin, setShowLogin] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [isReg, setIsReg] = useState(false);
  const [nameIn, setNameIn] = useState('');
  const [emailIn, setEmailIn] = useState('');
  const [passIn, setPassIn] = useState('');
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    getProducts();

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

  async function getProducts() {
    const { data, error } = await supabase.from('product2').select('*');
    if (error) { setError(error.message); return; }
    setProducts(data ?? []);
  }

  // Veritabanından dinamik benzersiz filtre seçenekleri
  const dynamicOptions = useMemo(() => {
    const difficulties = Array.from(
      new Set(products.map(p => p.difficulty).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, 'tr'));

    const cuisines = Array.from(
      new Set(products.map(p => p.cuisine).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, 'tr'));

    const servings = Array.from(
      new Set(products.map(p => p.servings).filter(v => v !== null && v !== undefined))
    ).sort((a, b) => a - b);

    const mealTypes = Array.from(
      new Set(products.flatMap(p => parseStringArray(p.meal_type)))
    ).sort((a, b) => a.localeCompare(b, 'tr'));

    return { difficulties, cuisines, servings, mealTypes };
  }, [products]);

  // Aktif filtre ve sıralama sayısı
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
    if (appliedFilters.sortBy !== 'default') count++;
    return count;
  }, [appliedFilters]);

  // Filtrelenmiş ve sıralanmış liste
  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    const filtered = products.filter(item => {
      if (query && !item.isim.toLowerCase().includes(query)) return false;

      if (appliedFilters.difficulty && item.difficulty !== appliedFilters.difficulty) return false;
      if (appliedFilters.cuisine && item.cuisine !== appliedFilters.cuisine) return false;
      if (appliedFilters.servings && String(item.servings) !== appliedFilters.servings) return false;

      if (appliedFilters.mealType) {
        const meals = parseStringArray(item.meal_type);
        if (!meals.includes(appliedFilters.mealType)) return false;
      }

      if (!matchesRange(item.prep_time_minutes ?? 0, appliedFilters.prepRange)) return false;
      if (!matchesRange(item.cook_time_minutes ?? 0, appliedFilters.cookRange)) return false;
      if (!matchesRange(item.calories_per_serving ?? 0, appliedFilters.calorieRange)) return false;
      if (!matchesRange(getPrice(item.id), appliedFilters.priceRange)) return false;

      return true;
    });

    const sorted = [...filtered];
    switch (appliedFilters.sortBy) {
      case 'name_asc':
        sorted.sort((a, b) => a.isim.localeCompare(b.isim, 'tr'));
        break;
      case 'name_desc':
        sorted.sort((a, b) => b.isim.localeCompare(a.isim, 'tr'));
        break;
      case 'rating_desc':
        sorted.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
        break;
      case 'price_asc':
        sorted.sort((a, b) => getPrice(a.id) - getPrice(b.id));
        break;
      case 'price_desc':
        sorted.sort((a, b) => getPrice(b.id) - getPrice(a.id));
        break;
      case 'prep_asc':
        sorted.sort((a, b) => (a.prep_time_minutes ?? 0) - (b.prep_time_minutes ?? 0));
        break;
      case 'cook_asc':
        sorted.sort((a, b) => (a.cook_time_minutes ?? 0) - (b.cook_time_minutes ?? 0));
        break;
      case 'calories_asc':
        sorted.sort((a, b) => (a.calories_per_serving ?? 0) - (b.calories_per_serving ?? 0));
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
    setDraftFilters(prev => ({
      ...prev,
      [key]: prev[key] === value ? '' : value,
    }));
  };

  const handleAuth = async () => {
    setAuthError('');
    if (isReg) {
      if (!nameIn || !emailIn || !passIn) { setAuthError("Tüm alanları doldurun."); return; }
      const { error } = await supabase.auth.signUp({
        email: emailIn,
        password: passIn,
        options: { data: { full_name: nameIn } }
      });
      if (error) setAuthError(error.message);
      else {
        Alert.alert("Başarılı", "Kayıt oldunuz! Şimdi giriş yapabilirsiniz.");
        setIsReg(false);
        setPassIn('');
      }
    } else {
      if (!emailIn || !passIn) { setAuthError("E-posta ve şifre girin."); return; }
      const { error } = await supabase.auth.signInWithPassword({ email: emailIn, password: passIn });
      if (error) setAuthError("Giriş başarısız. Bilgileri kontrol edin.");
      else {
        setShowLogin(false);
        setPassIn('');
        setEmailIn('');
      }
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut({ scope: 'local' });
    setSession(null);
    setShowProfile(false);
  };

  const toggleFavorite = async (item: ProductItem) => {
    if (!session) { setShowLogin(true); return; }
    const isFav = favorites.some((fav: any) => fav.id === item.id);
    const newFavs = isFav ? favorites.filter((fav: any) => fav.id !== item.id) : [...favorites, item];
    setFavorites(newFavs);
    await AsyncStorage.setItem('local_favs', JSON.stringify(newFavs));
    DeviceEventEmitter.emit('favoritesUpdated', newFavs);
  };

  const addToCart = async (item: ProductItem) => {
    if (!session) { setShowLogin(true); return; }
    const newCart = [...cart, item];
    setCart(newCart);
    await AsyncStorage.setItem('local_cart', JSON.stringify(newCart));
    DeviceEventEmitter.emit('cartUpdated', newCart);
    Alert.alert("Sepete Eklendi", `${item.isim} sepete eklendi!`);
  };

  const goToDetail = async (item: ProductItem) => {
    await AsyncStorage.setItem('selected_product', JSON.stringify(item));
    await AsyncStorage.setItem('return_to', '/product');
    router.push('/product-detail');
  };

  const renderChip = (label: string, selected: boolean, onPress: () => void) => (
    <TouchableOpacity
      key={label}
      onPress={onPress}
      style={tw`px-3.5 py-2 rounded-xl border mr-2 mb-2 ${
        selected
          ? 'bg-[#D25E38] border-[#D25E38]'
          : 'bg-gray-50 border-gray-200'
      }`}
    >
      <Text style={tw`text-xs font-semibold ${selected ? 'text-white' : 'text-gray-700'}`}>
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
      {/* Üst Başlık */}
      <View style={tw`flex-row justify-between items-center mb-3 px-4`}>
        <Text style={tw`text-2xl font-bold text-[#D25E38]`}>Tüm Menü</Text>
        {session ? (
          <TouchableOpacity onPress={() => setShowProfile(true)} style={tw`bg-gray-100 p-2 rounded-full`}>
            <Text style={tw`text-lg`}>👤</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={() => { setShowLogin(true); setIsReg(false); setAuthError(''); }}
            style={tw`bg-[#D25E38]/10 px-4 py-2 rounded-full`}
          >
            <Text style={tw`text-[#D25E38] font-bold text-sm`}>Giriş Yap</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Arama ve Filtrele Butonu */}
      <View style={tw`px-4 mb-3 flex-row items-center gap-2`}>
        <View style={tw`flex-1 flex-row items-center bg-gray-100 rounded-xl px-3 py-2.5`}>
          <Text style={tw`text-gray-400 mr-2 text-base`}>🔍</Text>
          <TextInput
            style={tw`flex-1 text-sm text-gray-800 font-medium p-0`}
            placeholder="Yemek ara..."
            placeholderTextColor="#9CA3AF"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')} style={tw`p-1`}>
              <Text style={tw`text-gray-400 font-bold text-xs`}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          onPress={openFilterModal}
          style={tw`flex-row items-center px-3.5 py-2.5 rounded-xl border ${
            activeFilterCount > 0
              ? 'bg-[#D25E38] border-[#D25E38]'
              : 'bg-white border-gray-200'
          }`}
        >
          <Text style={tw`text-sm mr-1`}>⚙️</Text>
          <Text style={tw`text-sm font-bold ${activeFilterCount > 0 ? 'text-white' : 'text-gray-700'}`}>
            Filtrele
          </Text>
          {activeFilterCount > 0 && (
            <View style={tw`ml-1.5 bg-white px-1.5 py-0.5 rounded-full`}>
              <Text style={tw`text-[#D25E38] text-[10px] font-extrabold`}>{activeFilterCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Sonuç Sayısı ve Hızlı Temizleme */}
      <View style={tw`px-4 mb-3 flex-row justify-between items-center`}>
        <Text style={tw`text-xs text-gray-500 font-medium`}>
          {filteredProducts.length} yemek listeleniyor
        </Text>
        {activeFilterCount > 0 && (
          <TouchableOpacity onPress={resetFilters}>
            <Text style={tw`text-xs text-[#D25E38] font-bold`}>Filtreleri Temizle</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Ürün Listesi */}
      <FlatList
        data={filteredProducts}
        keyExtractor={(item) => item.id.toString()}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={tw`px-4 pb-6`}
        ListEmptyComponent={
          <View style={tw`items-center justify-center py-12`}>
            <Text style={tw`text-4xl mb-3`}>🍽️</Text>
            <Text style={tw`text-gray-500 text-sm font-medium mb-3`}>Eşleşen yemek bulunamadı.</Text>
            {activeFilterCount > 0 && (
              <TouchableOpacity onPress={resetFilters} style={tw`bg-[#D25E38]/10 px-4 py-2 rounded-xl`}>
                <Text style={tw`text-[#D25E38] font-bold text-xs`}>Filtreleri Sıfırla</Text>
              </TouchableOpacity>
            )}
          </View>
        }
        renderItem={({ item }) => {
          const totalTime = (item.prep_time_minutes ?? 0) + (item.cook_time_minutes ?? 0);
          return (
            <View style={tw`mb-5 bg-white rounded-2xl border border-gray-200 shadow-md overflow-hidden relative`}>
              <TouchableOpacity onPress={() => goToDetail(item)} activeOpacity={0.9}>
                <Image source={{ uri: item.image }} style={tw`w-full h-48`} resizeMode="cover" />
              </TouchableOpacity>

              {session && (
                <TouchableOpacity
                  onPress={() => toggleFavorite(item)}
                  style={tw`absolute top-3 right-3 bg-white/80 p-2 rounded-full z-20`}
                >
                  <Text>{favorites.some((fav: any) => fav.id === item.id) ? '❤️' : '🤍'}</Text>
                </TouchableOpacity>
              )}

              <View style={tw`p-4`}>
                <TouchableOpacity onPress={() => goToDetail(item)}>
                  <Text style={tw`text-xl text-gray-800 font-bold mb-2`}>{item.isim}</Text>
                </TouchableOpacity>

                {/* Özet Bilgiler: Süre, Kişi Sayısı, Kalori, Zorluk, Puan */}
                <View style={tw`flex-row flex-wrap items-center gap-1.5 mb-4`}>
                  <Text style={tw`text-xs text-yellow-700 font-bold bg-yellow-100 px-2 py-1 rounded-md overflow-hidden`}>
                    ⭐ {item.rating}
                  </Text>
                  <Text style={tw`text-xs text-gray-600 font-medium bg-gray-100 px-2 py-1 rounded-md overflow-hidden`}>
                    ⏱️ {totalTime} dk
                  </Text>
                  <Text style={tw`text-xs text-gray-600 font-medium bg-gray-100 px-2 py-1 rounded-md overflow-hidden`}>
                    👥 {item.servings} Kişilik
                  </Text>
                  <Text style={tw`text-xs text-gray-600 font-medium bg-gray-100 px-2 py-1 rounded-md overflow-hidden`}>
                    🔥 {item.calories_per_serving} kcal
                  </Text>
                  <Text style={tw`text-xs text-gray-600 font-medium bg-gray-100 px-2 py-1 rounded-md overflow-hidden`}>
                    🍳 {item.difficulty}
                  </Text>
                </View>

                <View style={tw`flex-row justify-between items-center`}>
                  <Text style={tw`font-extrabold text-[#D25E38] text-xl`}>{getPrice(item.id)} ₺</Text>
                  {session && (
                    <TouchableOpacity onPress={() => addToCart(item)} style={tw`bg-[#D25E38] px-6 py-3 rounded-xl`}>
                      <Text style={tw`text-white text-base font-bold`}>Sepete Ekle</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>
          );
        }}
      />

      {/* Filtreleme ve Sıralama Modalı */}
      <Modal visible={showFilterModal} animationType="slide" transparent>
        <View style={tw`flex-1 justify-end bg-black/50`}>
          <View style={tw`bg-white rounded-t-3xl max-h-[85%] overflow-hidden`}>
            {/* Modal Başlık */}
            <View style={tw`flex-row justify-between items-center px-5 py-4 border-b border-gray-100`}>
              <Text style={tw`text-xl font-bold text-gray-800`}>Filtrele & Sırala</Text>
              <TouchableOpacity onPress={() => setShowFilterModal(false)} style={tw`p-1`}>
                <Text style={tw`font-bold text-gray-500 text-base`}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Modal İçerik */}
            <ScrollView style={tw`px-5 pt-4`} contentContainerStyle={tw`pb-6`} showsVerticalScrollIndicator={false}>
              {/* Sıralama */}
              <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>Sıralama</Text>
              <View style={tw`flex-row flex-wrap mb-4`}>
                {SORT_OPTIONS.map(opt =>
                  renderChip(opt.label, draftFilters.sortBy === opt.value, () =>
                    setDraftFilters(prev => ({ ...prev, sortBy: opt.value }))
                  )
                )}
              </View>

              {/* Zorluk */}
              {dynamicOptions.difficulties.length > 0 && (
                <>
                  <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>Zorluk</Text>
                  <View style={tw`flex-row flex-wrap mb-4`}>
                    {dynamicOptions.difficulties.map(diff =>
                      renderChip(diff, draftFilters.difficulty === diff, () => toggleDraftValue('difficulty', diff))
                    )}
                  </View>
                </>
              )}

              {/* Mutfak */}
              {dynamicOptions.cuisines.length > 0 && (
                <>
                  <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>Mutfak</Text>
                  <View style={tw`flex-row flex-wrap mb-4`}>
                    {dynamicOptions.cuisines.map(cui =>
                      renderChip(cui, draftFilters.cuisine === cui, () => toggleDraftValue('cuisine', cui))
                    )}
                  </View>
                </>
              )}

              {/* Kişi Sayısı */}
              {dynamicOptions.servings.length > 0 && (
                <>
                  <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>Kişi Sayısı</Text>
                  <View style={tw`flex-row flex-wrap mb-4`}>
                    {dynamicOptions.servings.map(srv =>
                      renderChip(`${srv} Kişilik`, draftFilters.servings === String(srv), () =>
                        toggleDraftValue('servings', String(srv))
                      )
                    )}
                  </View>
                </>
              )}

              {/* Öğün */}
              {dynamicOptions.mealTypes.length > 0 && (
                <>
                  <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>Öğün</Text>
                  <View style={tw`flex-row flex-wrap mb-4`}>
                    {dynamicOptions.mealTypes.map(meal =>
                      renderChip(meal, draftFilters.mealType === meal, () => toggleDraftValue('mealType', meal))
                    )}
                  </View>
                </>
              )}

              {/* Hazırlık Süresi */}
              <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>Hazırlık Süresi</Text>
              <View style={tw`flex-row flex-wrap mb-4`}>
                {PREP_RANGES.map(r =>
                  renderChip(r.label, draftFilters.prepRange === r.value, () => toggleDraftValue('prepRange', r.value))
                )}
              </View>

              {/* Pişirme Süresi */}
              <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>Pişirme Süresi</Text>
              <View style={tw`flex-row flex-wrap mb-4`}>
                {COOK_RANGES.map(r =>
                  renderChip(r.label, draftFilters.cookRange === r.value, () => toggleDraftValue('cookRange', r.value))
                )}
              </View>

              {/* Kalori */}
              <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>Kalori</Text>
              <View style={tw`flex-row flex-wrap mb-4`}>
                {CALORIE_RANGES.map(r =>
                  renderChip(r.label, draftFilters.calorieRange === r.value, () =>
                    toggleDraftValue('calorieRange', r.value)
                  )
                )}
              </View>

              {/* Fiyat */}
              <Text style={tw`text-sm font-bold text-gray-800 mb-2`}>Fiyat</Text>
              <View style={tw`flex-row flex-wrap mb-2`}>
                {PRICE_RANGES.map(r =>
                  renderChip(r.label, draftFilters.priceRange === r.value, () =>
                    toggleDraftValue('priceRange', r.value)
                  )
                )}
              </View>
            </ScrollView>

            {/* Alt Aksiyon Butonları */}
            <View style={tw`flex-row gap-3 px-5 py-4 border-t border-gray-100 bg-white`}>
              <TouchableOpacity
                onPress={resetFilters}
                style={tw`flex-1 bg-gray-100 py-3.5 rounded-xl items-center`}
              >
                <Text style={tw`text-gray-700 font-bold text-base`}>Temizle</Text>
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

      {/* Giriş / Kayıt Modalı */}
      <Modal visible={showLogin} animationType="slide" transparent>
        <View style={tw`flex-1 justify-end bg-black/50`}>
          <View style={tw`bg-white rounded-t-3xl p-6 shadow-2xl`}>
            <View style={tw`flex-row justify-between items-center mb-6`}>
              <Text style={tw`text-2xl font-bold text-gray-800`}>{isReg ? 'Kayıt Ol' : 'Giriş Yap'}</Text>
              <TouchableOpacity onPress={() => setShowLogin(false)}>
                <Text style={tw`font-bold text-gray-500 text-base`}>✕</Text>
              </TouchableOpacity>
            </View>
            {authError ? (
              <View style={tw`bg-red-50 p-3 rounded-xl mb-4`}>
                <Text style={tw`text-red-500 text-center font-bold`}>{authError}</Text>
              </View>
            ) : null}
            {isReg && (
              <TextInput
                style={tw`bg-gray-100 p-4 rounded-xl mb-4`}
                placeholder="Ad Soyad"
                value={nameIn}
                onChangeText={setNameIn}
              />
            )}
            <TextInput
              style={tw`bg-gray-100 p-4 rounded-xl mb-4`}
              placeholder="E-posta"
              autoCapitalize="none"
              value={emailIn}
              onChangeText={setEmailIn}
            />
            <TextInput
              style={tw`bg-gray-100 p-4 rounded-xl mb-6`}
              placeholder="Şifre"
              secureTextEntry
              value={passIn}
              onChangeText={setPassIn}
            />
            <TouchableOpacity onPress={handleAuth} style={tw`bg-[#D25E38] py-4 rounded-xl items-center mb-4`}>
              <Text style={tw`text-white font-bold text-lg`}>{isReg ? 'Kayıt Ol' : 'Giriş Yap'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { setIsReg(!isReg); setAuthError(''); }}>
              <Text style={tw`text-[#D25E38] font-bold text-center`}>
                {isReg ? 'Zaten hesabın var mı? Giriş Yap' : 'Hesabın yok mu? Kayıt Ol'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Profil Modalı */}
      <Modal visible={showProfile} animationType="slide" transparent>
        <View style={tw`flex-1 justify-end bg-black/50`}>
          <View style={tw`bg-white rounded-t-3xl p-6 items-center shadow-2xl relative`}>
            <TouchableOpacity onPress={() => setShowProfile(false)} style={tw`absolute top-5 right-5`}>
              <Text style={tw`font-bold text-gray-500 text-base`}>✕</Text>
            </TouchableOpacity>
            <Text style={tw`text-5xl mb-2 mt-4`}>👤</Text>
            <Text style={tw`text-2xl font-bold text-gray-800`}>
              {session?.user?.user_metadata?.full_name || 'Kullanıcı'}
            </Text>
            <Text style={tw`text-gray-500 mb-6`}>{session?.user?.email}</Text>
            <TouchableOpacity
              onPress={handleLogout}
              style={tw`bg-red-50 w-full py-4 rounded-xl items-center border border-red-100`}
            >
              <Text style={tw`text-red-500 font-bold text-lg`}>Çıkış Yap</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}