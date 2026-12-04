import { DeviceEventEmitter } from 'react-native';
import { supabase } from './supabase';

export const calculatePrice = (id: number) => Math.floor(id * 3 + 80);

export const getCartTotalCount = (cart: any[]) =>
  cart.reduce((sum, item) => sum + (item.adet || 1), 0);

export function showToast(message: string, type: 'success' | 'info' | 'error' = 'success') {
  DeviceEventEmitter.emit('showToast', { message, type });
}

async function getUserMeta() {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  const email = user?.email ?? '';
  const adSoyad = user?.user_metadata?.full_name || (email ? email.split('@')[0] : 'Kullanıcı');
  return { adSoyad, email };
}

// --- FAVORİLER ---
export async function fetchFavorites(userId: string) {
  const { data, error } = await supabase
    .from('favoriler')
    .select('product_id, product2(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Favoriler alınamadı:', error.message);
    return [];
  }

  const list = (data ?? [])
    .map((row: any) => (Array.isArray(row.product2) ? row.product2[0] : row.product2))
    .filter(Boolean);

  DeviceEventEmitter.emit('favoritesUpdated', list);
  return list;
}

export async function toggleFavoriteInDb(userId: string, item: any, currentFavs: any[]) {
  const isFav = currentFavs.some((f: any) => f.id === item.id);

  if (isFav) {
    const { error } = await supabase
      .from('favoriler')
      .delete()
      .eq('user_id', userId)
      .eq('product_id', item.id);

    if (error) {
      console.error('Favori silinemedi:', error.message);
      return currentFavs;
    }
    const updated = currentFavs.filter((f: any) => f.id !== item.id);
    DeviceEventEmitter.emit('favoritesUpdated', updated);
    showToast(`${item.isim} favorilerden çıkarıldı`, 'info');
    return updated;
  } else {
    const { adSoyad, email } = await getUserMeta();
    const { error } = await supabase.from('favoriler').insert({
      user_id: userId,
      product_id: item.id,
      kullanici_adi: adSoyad,
      kullanici_email: email,
      urun_adi: item.isim,
    });

    if (error) {
      console.error('Favori eklenemedi:', error.message);
      return currentFavs;
    }
    const updated = [item, ...currentFavs];
    DeviceEventEmitter.emit('favoritesUpdated', updated);
    showToast(`${item.isim} favorilere eklendi ❤️`, 'success');
    return updated;
  }
}

export async function removeFavoriteInDb(userId: string, productId: number, currentFavs: any[]) {
  const { error } = await supabase
    .from('favoriler')
    .delete()
    .eq('user_id', userId)
    .eq('product_id', productId);

  if (error) {
    console.error('Favori silinemedi:', error.message);
    return currentFavs;
  }
  const updated = currentFavs.filter((f: any) => f.id !== productId);
  DeviceEventEmitter.emit('favoritesUpdated', updated);
  showToast('Favorilerden çıkarıldı', 'info');
  return updated;
}

// --- SEPET ---
export async function fetchCart(userId: string) {
  const { data, error } = await supabase
    .from('sepet')
    .select('id, product_id, adet, product2(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Sepet alınamadı:', error.message);
    return [];
  }

  const list = (data ?? [])
    .map((row: any) => {
      const prod = Array.isArray(row.product2) ? row.product2[0] : row.product2;
      return prod ? { ...prod, adet: row.adet ?? 1 } : null;
    })
    .filter(Boolean);

  DeviceEventEmitter.emit('cartUpdated', list);
  return list;
}

export async function addToCartInDb(userId: string, item: any) {
  const { data: existing } = await supabase
    .from('sepet')
    .select('id, adet')
    .eq('user_id', userId)
    .eq('product_id', item.id)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from('sepet')
      .update({ adet: existing.adet + 1 })
      .eq('id', existing.id);
    if (error) console.error('Sepet güncellenemedi:', error.message);
  } else {
    const { adSoyad, email } = await getUserMeta();
    const { error } = await supabase.from('sepet').insert({
      user_id: userId,
      product_id: item.id,
      adet: 1,
      kullanici_adi: adSoyad,
      kullanici_email: email,
      urun_adi: item.isim,
    });
    if (error) console.error('Sepete eklenemedi:', error.message);
  }

  showToast(`${item.isim} sepete eklendi 🛒`, 'success');
  return await fetchCart(userId);
}

export async function updateCartQuantityInDb(userId: string, productId: number, newAdet: number) {
  if (newAdet <= 0) {
    return await removeFromCartInDb(userId, productId);
  }

  const { error } = await supabase
    .from('sepet')
    .update({ adet: newAdet })
    .eq('user_id', userId)
    .eq('product_id', productId);

  if (error) console.error('Adet güncellenemedi:', error.message);
  return await fetchCart(userId);
}

export async function removeFromCartInDb(userId: string, productId: number) {
  const { error } = await supabase
    .from('sepet')
    .delete()
    .eq('user_id', userId)
    .eq('product_id', productId);

  if (error) console.error('Sepetten silinemedi:', error.message);
  return await fetchCart(userId);
}

// --- SİPARİŞLER ---
export async function fetchOrders(userId: string) {
  const { data, error } = await supabase
    .from('siparisler')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Siparişler alınamadı:', error.message);
    return [];
  }
  return data ?? [];
}

export async function createOrderInDb(userId: string, cartItems: any[], totalPrice: number) {
  const { adSoyad, email } = await getUserMeta();

  const urunlerPayload = cartItems.map((item) => ({
    product_id: item.id,
    isim: item.isim,
    adet: item.adet || 1,
    birim_fiyat: calculatePrice(item.id),
    toplam_fiyat: calculatePrice(item.id) * (item.adet || 1),
    image: item.image,
  }));

  const { data: orderData, error: insertError } = await supabase
    .from('siparisler')
    .insert({
      user_id: userId,
      kullanici_adi: adSoyad,
      kullanici_email: email,
      urunler: urunlerPayload,
      toplam_tutar: totalPrice,
      durum: 'Sipariş Alındı',
    })
    .select('id')
    .single();

  if (insertError || !orderData) {
    return { error: insertError?.message || 'Sipariş oluşturulamadı' };
  }

  const detaylarPayload = cartItems.map((item) => {
    const adet = item.adet || 1;
    const birimFiyat = calculatePrice(item.id);
    return {
      siparis_id: orderData.id,
      user_id: userId,
      kullanici_adi: adSoyad,
      kullanici_email: email,
      product_id: item.id,
      urun_adi: item.isim,
      adet,
      birim_fiyat: birimFiyat,
      toplam_fiyat: birimFiyat * adet,
    };
  });

  const { error: detayError } = await supabase
    .from('siparis_detaylari')
    .insert(detaylarPayload);

  if (detayError) {
    console.error('Sipariş detayları kaydedilemedi:', detayError.message);
  }

  await supabase.from('sepet').delete().eq('user_id', userId);
  DeviceEventEmitter.emit('cartUpdated', []);
  return { error: null };
}