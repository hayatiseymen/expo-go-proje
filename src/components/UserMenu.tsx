import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  TextInput,
  ScrollView,
  DeviceEventEmitter,
} from 'react-native';
import tw from 'twrnc';
import { supabase } from '../lib/supabase';
import { fetchOrders, showToast } from '../lib/userData';

type UserMenuProps = {
  openLoginSignal?: number;
};

export default function UserMenu({ openLoginSignal = 0 }: UserMenuProps) {
  const [session, setSession] = useState<any>(null);
  const [showLogin, setShowLogin] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [profileTab, setProfileTab] = useState<'profil' | 'siparisler'>('profil');

  const [orders, setOrders] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [isReg, setIsReg] = useState(false);
  const [nameIn, setNameIn] = useState('');
  const [emailIn, setEmailIn] = useState('');
  const [passIn, setPassIn] = useState('');
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (openLoginSignal > 0 && !session) {
      setIsReg(false);
      setAuthError('');
      setShowLogin(true);
    }
  }, [openLoginSignal]);

  const loadUserOrders = async () => {
    if (!session?.user?.id) return;
    setOrdersLoading(true);
    const data = await fetchOrders(session.user.id);
    setOrders(data);
    setOrdersLoading(false);
  };

  const openProfileModal = () => {
    setProfileTab('profil');
    setShowProfile(true);
    loadUserOrders();
  };

  const handleAuth = async () => {
    setAuthError('');
    if (isReg) {
      if (!nameIn.trim() || !emailIn.trim() || !passIn.trim()) {
        setAuthError('Tüm alanları doldurun.');
        return;
      }
      const { error } = await supabase.auth.signUp({
        email: emailIn.trim(),
        password: passIn,
        options: { data: { full_name: nameIn.trim() } },
      });
      if (error) {
        setAuthError(error.message);
      } else {
        showToast('Kayıt başarılı! Şimdi giriş yapabilirsiniz.', 'success');
        setIsReg(false);
        setPassIn('');
      }
    } else {
      if (!emailIn.trim() || !passIn.trim()) {
        setAuthError('E-posta ve şifre girin.');
        return;
      }
      const { error } = await supabase.auth.signInWithPassword({
        email: emailIn.trim(),
        password: passIn,
      });
      if (error) {
        setAuthError('Hesap bulunamadı veya şifre yanlış.');
      } else {
        setShowLogin(false);
        setPassIn('');
        setEmailIn('');
        showToast('Hoş geldiniz!', 'success');
      }
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut({ scope: 'local' });
    setSession(null);
    setOrders([]);
    DeviceEventEmitter.emit('favoritesUpdated', []);
    DeviceEventEmitter.emit('cartUpdated', []);
    setShowProfile(false);
    showToast('Çıkış yapıldı', 'info');
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString('tr-TR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <>
      {session ? (
        <TouchableOpacity onPress={openProfileModal} style={tw`bg-gray-100 p-2 rounded-full`}>
          <Text style={tw`text-lg`}>👤</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          onPress={() => {
            setShowLogin(true);
            setIsReg(false);
            setAuthError('');
          }}
          style={tw`bg-[#D25E38]/10 px-4 py-2 rounded-full`}
        >
          <Text style={tw`text-[#D25E38] font-bold text-sm`}>Giriş Yap</Text>
        </TouchableOpacity>
      )}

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
              keyboardType="email-address"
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

            <TouchableOpacity
              onPress={() => {
                setIsReg(!isReg);
                setAuthError('');
              }}
            >
              <Text style={tw`text-[#D25E38] font-bold text-center`}>
                {isReg ? 'Zaten hesabın var mı? Giriş Yap' : 'Hesabın yok mu? Kayıt Ol'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Profil & Siparişlerim Modalı */}
      <Modal visible={showProfile} animationType="slide" transparent>
        <View style={tw`flex-1 justify-end bg-black/50`}>
          <View style={tw`bg-white rounded-t-3xl max-h-[82%] overflow-hidden shadow-2xl`}>
            {/* Üst Başlık ve Sekmeler */}
            <View style={tw`px-5 pt-5 pb-3 border-b border-gray-100`}>
              <View style={tw`flex-row justify-between items-center mb-4`}>
                <Text style={tw`text-xl font-bold text-gray-800`}>Hesabım</Text>
                <TouchableOpacity onPress={() => setShowProfile(false)} style={tw`p-1`}>
                  <Text style={tw`font-bold text-gray-500 text-base`}>✕</Text>
                </TouchableOpacity>
              </View>

              <View style={tw`flex-row bg-gray-100 p-1 rounded-xl`}>
                <TouchableOpacity
                  onPress={() => setProfileTab('profil')}
                  style={tw`flex-1 py-2.5 rounded-lg items-center ${
                    profileTab === 'profil' ? 'bg-white shadow-sm' : ''
                  }`}
                >
                  <Text
                    style={tw`text-sm font-bold ${
                      profileTab === 'profil' ? 'text-[#D25E38]' : 'text-gray-500'
                    }`}
                  >
                    👤 Profil
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    setProfileTab('siparisler');
                    loadUserOrders();
                  }}
                  style={tw`flex-1 py-2.5 rounded-lg items-center ${
                    profileTab === 'siparisler' ? 'bg-white shadow-sm' : ''
                  }`}
                >
                  <Text
                    style={tw`text-sm font-bold ${
                      profileTab === 'siparisler' ? 'text-[#D25E38]' : 'text-gray-500'
                    }`}
                  >
                    📦 Siparişlerim ({orders.length})
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {profileTab === 'profil' ? (
              <View style={tw`p-6 items-center`}>
                <Text style={tw`text-5xl mb-2 mt-2`}>👤</Text>
                <Text style={tw`text-2xl font-bold text-gray-800`}>
                  {session?.user?.user_metadata?.full_name || 'Kullanıcı'}
                </Text>
                <Text style={tw`text-gray-500 mb-6`}>{session?.user?.email}</Text>

                <TouchableOpacity
                  onPress={handleLogout}
                  style={tw`bg-red-50 w-full py-3.5 rounded-xl items-center border border-red-100`}
                >
                  <Text style={tw`text-red-500 font-bold text-base`}>Çıkış Yap</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <ScrollView style={tw`px-5 pt-4`} contentContainerStyle={tw`pb-8`} showsVerticalScrollIndicator={false}>
                {ordersLoading ? (
                  <View style={tw`py-12 items-center`}>
                    <Text style={tw`text-gray-500`}>Siparişler yükleniyor...</Text>
                  </View>
                ) : orders.length === 0 ? (
                  <View style={tw`py-12 items-center`}>
                    <Text style={tw`text-4xl mb-3`}>🧾</Text>
                    <Text style={tw`text-gray-500 font-medium`}>Henüz verilmiş bir siparişiniz yok.</Text>
                  </View>
                ) : (
                  orders.map((order) => {
                    const urunler = Array.isArray(order.urunler) ? order.urunler : [];
                    return (
                      <View
                        key={order.id}
                        style={tw`bg-gray-50 rounded-2xl p-4 mb-3 border border-gray-100`}
                      >
                        <View style={tw`flex-row justify-between items-center mb-2`}>
                          <Text style={tw`font-bold text-gray-800 text-sm`}>Sipariş #{order.id}</Text>
                          <View style={tw`bg-emerald-100 px-2.5 py-1 rounded-full`}>
                            <Text style={tw`text-emerald-700 text-[11px] font-bold`}>{order.durum}</Text>
                          </View>
                        </View>

                        <Text style={tw`text-xs text-gray-400 mb-3`}>{formatDate(order.created_at)}</Text>

                        {urunler.map((u: any, idx: number) => (
                          <View key={idx} style={tw`flex-row justify-between items-center mb-1.5`}>
                            <Text style={tw`text-sm text-gray-700 flex-1 mr-2`} numberOfLines={1}>
                              {u.adet}x {u.isim}
                            </Text>
                            <Text style={tw`text-sm font-semibold text-gray-700`}>{u.toplam_fiyat} ₺</Text>
                          </View>
                        ))}

                        <View style={tw`border-t border-gray-200 mt-2 pt-2 flex-row justify-between items-center`}>
                          <Text style={tw`text-xs font-bold text-gray-500`}>Toplam</Text>
                          <Text style={tw`text-base font-extrabold text-[#D25E38]`}>
                            {order.toplam_tutar} ₺
                          </Text>
                        </View>
                      </View>
                    );
                  })
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}