import React, { useState, useEffect, useRef } from 'react';
import { Text, View, TextInput, ScrollView, Image, TouchableOpacity, Alert, DeviceEventEmitter, Modal } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import tw from 'twrnc';
import { supabase } from '../lib/supabase';

type Product = {
  id: number;
  isim: string;
  image: string;
  rating: number;
  review_count: number;
  prep_time_minutes: number;
  calories_per_serving: number;
  difficulty: string;
  ingredients?: any;
  instructions?: any;
};

export default function App() {
  const router = useRouter();
  
  const [session, setSession] = useState<any>(null);
  const [search, setSearch] = useState('');
  const scrollRef = useRef<any>(null);
  const [featured, setFeatured] = useState<Product[]>([]);
  const [allItems, setAllItems] = useState<Product[]>([]);
  const [cart, setCart] = useState<Product[]>([]);
  const [favorites, setFavorites] = useState<Product[]>([]); 

  const [showLogin, setShowLogin] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [isReg, setIsReg] = useState(false);
  const [nameIn, setNameIn] = useState('');
  const [emailIn, setEmailIn] = useState('');
  const [passIn, setPassIn] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchProducts();

    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));

    AsyncStorage.getItem('local_cart').then(res => { if (res) setCart(JSON.parse(res)); });
    AsyncStorage.getItem('local_favs').then(res => { if (res) setFavorites(JSON.parse(res)); });

    const cSub = DeviceEventEmitter.addListener('cartUpdated', setCart);
    const fSub = DeviceEventEmitter.addListener('favoritesUpdated', setFavorites);

    return () => {
      cSub.remove();
      fSub.remove();
      authListener.subscription.unsubscribe();
    };
  }, []);

  async function fetchProducts() {
    const { data } = await supabase.from('product2').select('*');
    if (data?.length) {
      const shuf = [...data].sort(() => 0.5 - Math.random());
      setFeatured(shuf.slice(0, 5));
      setAllItems(shuf.slice(5)); 
    }
  }

  const results = search === '' ? [] : [...featured, ...allItems].filter(i => i.isim.toLowerCase().includes(search.toLowerCase()));
  const todaysMenu = allItems.slice(0, 6);

  const handleAuth = async () => {
    setError('');
    if (isReg) {
      if (!nameIn || !emailIn || !passIn) { setError("Tüm alanları doldurun."); return; }
      const { error } = await supabase.auth.signUp({ email: emailIn, password: passIn, options: { data: { full_name: nameIn } } });
      if (error) setError(error.message);
      else { Alert.alert("Başarılı", "Kayıt oldunuz! Giriş yapabilirsiniz."); setIsReg(false); setPassIn(''); }
    } else {
      if (!emailIn || !passIn) { setError("E-posta ve şifre girin."); return; }
      const { error } = await supabase.auth.signInWithPassword({ email: emailIn, password: passIn });
      if (error) setError("Hesap bulunamadı veya şifre yanlış.");
      else { setShowLogin(false); setPassIn(''); }
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut({ scope: 'local' });
    setSession(null);
    setShowProfile(false);
  };

  const toggleFav = async (item: Product) => {
    if (!session) { setShowLogin(true); return; }
    const exists = favorites.some(f => f.id === item.id);
    const updated = exists ? favorites.filter(f => f.id !== item.id) : [...favorites, item];
    setFavorites(updated);
    await AsyncStorage.setItem('local_favs', JSON.stringify(updated));
    DeviceEventEmitter.emit('favoritesUpdated', updated);
  };

  const addCart = async (item: Product) => {
    if (!session) { setShowLogin(true); return; }
    const updated = [...cart, item];
    setCart(updated);
    await AsyncStorage.setItem('local_cart', JSON.stringify(updated));
    DeviceEventEmitter.emit('cartUpdated', updated);
    Alert.alert("Sepete Eklendi", `${item.isim} sepete eklendi!`);
  };
  
  const goDetail = async (item: Product) => {
    await AsyncStorage.setItem('selected_product', JSON.stringify(item));
    await AsyncStorage.setItem('return_to', '/');
    router.push('/product-detail');
  };

  const renderCard = (item: Product) => (
    <View key={item.id} style={tw`w-[48%] bg-white rounded-2xl p-3 mb-4 shadow-sm border border-gray-100 relative`}>
      <TouchableOpacity onPress={() => goDetail(item)} activeOpacity={0.9}>
        <Image source={{ uri: item.image }} style={tw`w-full h-28 rounded-xl mb-3`} />
      </TouchableOpacity>
      
      {session && (
        <TouchableOpacity onPress={() => toggleFav(item)} style={tw`absolute top-4 right-4 bg-white/80 p-1.5 rounded-full z-20`}>
          <Text style={tw`text-xs`}>{favorites.some(f => f.id === item.id) ? '❤️' : '🤍'}</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity onPress={() => goDetail(item)}><Text style={tw`font-bold text-gray-800 mb-1`} numberOfLines={1}>{item.isim}</Text></TouchableOpacity>
      <Text style={tw`text-xs text-gray-500 mb-2`}>⭐ {item.rating}</Text>
      <View style={tw`flex-row justify-between items-center mt-auto`}>
        <Text style={tw`font-extrabold text-[#D25E38] text-base`}>{Math.floor(item.id * 3 + 80)} ₺</Text>
        
        {session && (
          <TouchableOpacity onPress={() => addCart(item)} style={tw`bg-[#D25E38] w-8 h-8 rounded-full items-center justify-center`}><Text style={tw`text-white text-lg font-bold leading-5`}>+</Text></TouchableOpacity>
        )}
      </View>
    </View>
  );

  return (
    <View style={tw`flex-1 bg-[#F9FAFB]`}>
      <StatusBar style="dark" />
      <View style={tw`pt-14 pb-4 px-5 bg-white flex-row justify-between items-center shadow-sm z-10`}>
        <TouchableOpacity onPress={() => setSearch('')}><Text style={tw`text-2xl font-extrabold text-[#D25E38]`}>GustoFood</Text></TouchableOpacity>
        {session ? (
          <TouchableOpacity onPress={() => setShowProfile(true)} style={tw`bg-gray-100 p-2 rounded-full`}><Text style={tw`text-lg`}>👤</Text></TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={() => { setShowLogin(true); setIsReg(false); setError(''); }} style={tw`bg-[#D25E38]/10 px-4 py-2 rounded-full`}><Text style={tw`text-[#D25E38] font-bold text-sm`}>Giriş Yap</Text></TouchableOpacity>
        )}
      </View>

      <ScrollView style={tw`flex-1`} contentContainerStyle={tw`pb-6`} showsVerticalScrollIndicator={false}>
        <View style={tw`px-5 mt-5`}>
          <View style={tw`flex-row items-center bg-gray-100 rounded-xl px-4 py-3`}>
            <Text style={tw`text-gray-400 mr-2 text-lg`}>🔍</Text>
            <TextInput style={tw`flex-1 text-base text-gray-800 font-medium`} placeholder="Yemek ara..." placeholderTextColor="#9CA3AF" value={search} onChangeText={setSearch} />
            {search.length > 0 && <TouchableOpacity onPress={() => setSearch('')}><Text style={tw`text-gray-400 font-bold`}>✕</Text></TouchableOpacity>}
          </View>
        </View>

        {search.length > 0 ? (
          <View style={tw`mt-6 px-5`}>
            <Text style={tw`text-xl font-bold text-gray-800 mb-4`}>Arama Sonuçları ({results.length})</Text>
            <View style={tw`flex-row flex-wrap justify-between`}>{results.length > 0 ? results.map(renderCard) : <Text style={tw`text-gray-500`}>Yemek bulunamadı.</Text>}</View>
          </View>
        ) : (
          <View>
            <Text style={tw`px-5 mt-8 text-xl font-bold text-gray-800 mb-4`}>Öne Çıkanlar</Text>
            <ScrollView ref={scrollRef} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20 }}>
              {featured.map((item) => (
                <View key={item.id} style={tw`w-72 bg-white rounded-2xl mb-2 mr-4 shadow-sm border border-gray-100 overflow-hidden relative`}>
                  <TouchableOpacity onPress={() => goDetail(item)}><Image source={{ uri: item.image }} style={tw`w-full h-40`} /></TouchableOpacity>
                  
                  {session && (
                    <TouchableOpacity onPress={() => toggleFav(item)} style={tw`absolute top-3 right-3 bg-white/80 p-2 rounded-full z-20`}><Text>{favorites.some(f => f.id === item.id) ? '❤️' : '🤍'}</Text></TouchableOpacity>
                  )}
                  
                  <View style={tw`p-4`}>
                    <TouchableOpacity onPress={() => goDetail(item)}><Text style={tw`font-bold text-gray-800 text-lg mb-2`} numberOfLines={1}>{item.isim}</Text></TouchableOpacity>
                    <View style={tw`flex-row items-center mb-3`}><View style={tw`bg-[#10B981] px-2 py-1 rounded-md mr-2`}><Text style={tw`text-white text-xs font-bold`}>{item.rating}</Text></View><Text style={tw`text-xs text-gray-500`}>🛵 {item.prep_time_minutes} dk</Text></View>
                    <View style={tw`flex-row justify-between items-center`}><Text style={tw`font-extrabold text-[#D25E38] text-lg`}>{Math.floor(item.id * 3 + 80)} ₺</Text>
                    {session && (
                      <TouchableOpacity onPress={() => addCart(item)} style={tw`bg-[#D25E38] px-4 py-2 rounded-xl`}><Text style={tw`text-white text-sm font-bold`}>Ekle</Text></TouchableOpacity>
                    )}
                    </View>
                  </View>
                </View>
              ))}
            </ScrollView>
            <Text style={tw`px-5 mt-6 text-xl font-bold text-gray-800 mb-4`}>Günün Menüsü</Text>
            <View style={tw`px-5 flex-row flex-wrap justify-between`}>{todaysMenu.map(renderCard)}</View>
          </View>
        )}
      </ScrollView>

      <Modal visible={showLogin} animationType="slide" transparent>
        <View style={tw`flex-1 justify-end bg-black/50`}>
          <View style={tw`bg-white rounded-t-3xl p-6 shadow-2xl`}>
            <View style={tw`flex-row justify-between items-center mb-6`}><Text style={tw`text-2xl font-bold text-gray-800`}>{isReg ? 'Kayıt Ol' : 'Giriş Yap'}</Text><TouchableOpacity onPress={() => setShowLogin(false)}><Text style={tw`font-bold text-gray-500 text-base`}>✕</Text></TouchableOpacity></View>
            {error ? <View style={tw`bg-red-50 p-3 rounded-xl mb-4`}><Text style={tw`text-red-500 text-center font-bold`}>{error}</Text></View> : null}
            {isReg && <TextInput style={tw`bg-gray-100 p-4 rounded-xl mb-4`} placeholder="Ad Soyad" value={nameIn} onChangeText={setNameIn} />}
            <TextInput style={tw`bg-gray-100 p-4 rounded-xl mb-4`} placeholder="E-posta" autoCapitalize="none" value={emailIn} onChangeText={setEmailIn} />
            <TextInput style={tw`bg-gray-100 p-4 rounded-xl mb-6`} placeholder="Şifre" secureTextEntry value={passIn} onChangeText={setPassIn} />
            <TouchableOpacity onPress={handleAuth} style={tw`bg-[#D25E38] py-4 rounded-xl items-center mb-4`}><Text style={tw`text-white font-bold text-lg`}>{isReg ? 'Kayıt Ol' : 'Giriş Yap'}</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => { setIsReg(!isReg); setError(''); }}><Text style={tw`text-[#D25E38] font-bold text-center`}>{isReg ? 'Zaten hesabın var mı? Giriş Yap' : 'Hesabın yok mu? Kayıt Ol'}</Text></TouchableOpacity>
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