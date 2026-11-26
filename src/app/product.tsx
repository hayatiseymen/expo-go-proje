import { useEffect, useState } from 'react';
import { FlatList, Text, View, Image, TouchableOpacity, Alert, DeviceEventEmitter, TextInput, Modal } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import tw from 'twrnc';
import { supabase } from '../lib/supabase';

type ProductItem = {
  id: number;
  isim: string;
  image: string;
  difficulty: string;
  calories_per_serving: number;
  rating: number;
  prep_time_minutes: number;
  review_count: number;
  ingredients: any;
  instructions: any;
};

export default function Product() {
  const router = useRouter();
  
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  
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
    const { data, error } = await supabase.from('product2').select();
    if (error) { setError(error.message); return; }
    setProducts(data ?? []);
  }

  const filteredProducts = search === '' 
    ? products 
    : products.filter(item => item.isim.toLowerCase().includes(search.toLowerCase()));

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

  if (error) return <View style={tw`flex-1 items-center justify-center bg-white`}><Text style={tw`text-red-500 font-bold`}>Hata: {error}</Text></View>;

  return (
    <View style={tw`flex-1 bg-white pt-12`}>
      <View style={tw`flex-row justify-between items-center mb-3 px-4`}>
        <Text style={tw`text-2xl font-bold text-[#D25E38]`}>Tüm Menü</Text>
        {session ? (
          <TouchableOpacity onPress={() => setShowProfile(true)} style={tw`bg-gray-100 p-2 rounded-full`}>
            <Text style={tw`text-lg`}>👤</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={() => { setShowLogin(true); setIsReg(false); setAuthError(''); }} style={tw`bg-[#D25E38]/10 px-4 py-2 rounded-full`}>
            <Text style={tw`text-[#D25E38] font-bold text-sm`}>Giriş Yap</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={tw`px-4 mb-4`}>
        <View style={tw`flex-row items-center bg-gray-100 rounded-lg px-3 py-2 border border-transparent focus:border-[#D25E38]/30`}>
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
      </View>
      
      <FlatList
        data={filteredProducts}
        keyExtractor={(item) => item.id.toString()}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={tw`px-4 pb-6`}
        ListEmptyComponent={
          <View style={tw`items-center justify-center py-10`}>
            <Text style={tw`text-4xl mb-3`}>🍽️</Text>
            <Text style={tw`text-gray-500 text-sm font-medium`}>Eşleşen yemek bulunamadı.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={tw`mb-5 bg-white rounded-2xl border border-gray-200 shadow-md overflow-hidden relative`}>
            <TouchableOpacity onPress={() => goToDetail(item)} activeOpacity={0.9}>
              <Image source={{ uri: item.image }} style={tw`w-full h-48`} resizeMode="cover" />
            </TouchableOpacity>
            
            {session && (
              <TouchableOpacity onPress={() => toggleFavorite(item)} style={tw`absolute top-3 right-3 bg-white/80 p-2 rounded-full z-20`}>
                <Text>{favorites.some((fav: any) => fav.id === item.id) ? '❤️' : '🤍'}</Text>
              </TouchableOpacity>
            )}

            <View style={tw`p-4`}>
              <TouchableOpacity onPress={() => goToDetail(item)}><Text style={tw`text-xl text-gray-800 font-bold mb-3`}>{item.isim}</Text></TouchableOpacity>
              <View style={tw`flex-row justify-between items-center mb-4`}>
                <Text style={tw`text-xs text-gray-600 font-medium bg-gray-100 px-2 py-1 rounded-md overflow-hidden`}>Zorluk: {item.difficulty}</Text>
                <Text style={tw`text-xs text-gray-600 font-medium bg-gray-100 px-2 py-1 rounded-md overflow-hidden`}>🔥 {item.calories_per_serving} kcal</Text>
                <Text style={tw`text-xs text-yellow-700 font-bold bg-yellow-100 px-2 py-1 rounded-md overflow-hidden`}>⭐ {item.rating}</Text>
              </View>
              <View style={tw`flex-row justify-between items-center`}>
                <Text style={tw`font-extrabold text-[#D25E38] text-xl`}>{Math.floor(item.id * 3 + 80)} ₺</Text>
                {session && (
                  <TouchableOpacity onPress={() => addToCart(item)} style={tw`bg-[#D25E38] px-6 py-3 rounded-xl`}><Text style={tw`text-white text-base font-bold`}>Sepete Ekle</Text></TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        )}
      />

      <Modal visible={showLogin} animationType="slide" transparent>
        <View style={tw`flex-1 justify-end bg-black/50`}>
          <View style={tw`bg-white rounded-t-3xl p-6 shadow-2xl`}>
            <View style={tw`flex-row justify-between items-center mb-6`}><Text style={tw`text-2xl font-bold text-gray-800`}>{isReg ? 'Kayıt Ol' : 'Giriş Yap'}</Text><TouchableOpacity onPress={() => setShowLogin(false)}><Text style={tw`font-bold text-gray-500 text-base`}>✕</Text></TouchableOpacity></View>
            {authError ? <View style={tw`bg-red-50 p-3 rounded-xl mb-4`}><Text style={tw`text-red-500 text-center font-bold`}>{authError}</Text></View> : null}
            {isReg && <TextInput style={tw`bg-gray-100 p-4 rounded-xl mb-4`} placeholder="Ad Soyad" value={nameIn} onChangeText={setNameIn} />}
            <TextInput style={tw`bg-gray-100 p-4 rounded-xl mb-4`} placeholder="E-posta" autoCapitalize="none" value={emailIn} onChangeText={setEmailIn} />
            <TextInput style={tw`bg-gray-100 p-4 rounded-xl mb-6`} placeholder="Şifre" secureTextEntry value={passIn} onChangeText={setPassIn} />
            <TouchableOpacity onPress={handleAuth} style={tw`bg-[#D25E38] py-4 rounded-xl items-center mb-4`}><Text style={tw`text-white font-bold text-lg`}>{isReg ? 'Kayıt Ol' : 'Giriş Yap'}</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => { setIsReg(!isReg); setAuthError(''); }}><Text style={tw`text-[#D25E38] font-bold text-center`}>{isReg ? 'Zaten hesabın var mı? Giriş Yap' : 'Hesabın yok mu? Kayıt Ol'}</Text></TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showProfile} animationType="slide" transparent>
        <View style={tw`flex-1 justify-end bg-black/50`}>
          <View style={tw`bg-white rounded-t-3xl p-6 items-center shadow-2xl relative`}>
            <TouchableOpacity onPress={() => setShowProfile(false)} style={tw`absolute top-5 right-5`}><Text style={tw`font-bold text-gray-500 text-base`}>✕</Text></TouchableOpacity>
            <Text style={tw`text-5xl mb-2 mt-4`}>👤</Text>
            <Text style={tw`text-2xl font-bold text-gray-800`}>{session?.user?.user_metadata?.full_name || 'Kullanıcı'}</Text>
            <Text style={tw`text-gray-500 mb-6`}>{session?.user?.email}</Text>
            <TouchableOpacity onPress={handleLogout} style={tw`bg-red-50 w-full py-4 rounded-xl items-center border border-red-100`}><Text style={tw`text-red-500 font-bold text-lg`}>Çıkış Yap</Text></TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}