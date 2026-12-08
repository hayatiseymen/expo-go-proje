# GustoFood — Mobil Yemek Uygulaması

**GustoFood**, React Native (Expo), TypeScript ve Supabase kullanılarak geliştirilmiş; yemek keşfi, detaylı filtreleme, favoriler, sepet ve sipariş takibi sunan bir mobil uygulamadır. Aynı Supabase veritabanı üzerinden [GustoFood Web](https://github.com/hayatiseymen/Next-js-proje) projesiyle senkronize çalışır.

## Özellikler

- **Ana Sayfa:** Öne çıkan lezzetler, günün menüsü, anlık yemek arama ve aşağı çekerek yenileme.
- **Keşfet & Filtreleme:** Zorluk, mutfak, kişi sayısı, öğün, hazırlık/pişirme süresi, kalori ve fiyat aralıklarına göre filtreleme ve sıralama.
- **Ürün Detay:** Malzeme listesi, adım adım hazırlanış, besin değerleri, puan ve sepete ekleme.
- **Kullanıcı Sistemi (Supabase Auth):** Kayıt olma, giriş yapma, profil görüntüleme ve geçmiş sipariş takibi.
- **Favoriler & Sepet:** Kullanıcı hesabına bağlı veritabanı senkronizasyonu ve sipariş özeti kartı.

## Kullanılan Teknolojiler

- **React Native** & **Expo** (Expo Router)
- **TypeScript**
- **Tailwind CSS** (`twrnc`)
- **Ionicons** (`@expo/vector-icons`)
- **Supabase** (Authentication & PostgreSQL)
- **AsyncStorage**

## Kurulum ve Çalıştırma

1. Repoyu klonlayın ve proje dizinine geçin:
   ```bash
   git clone [https://github.com/hayatiseymen/expo-go-proje.git](https://github.com/hayatiseymen/expo-go-proje.git)
   cd expo-go-proje
   ```

2. Bağımlılıkları yükleyin:
   ```bash
   npm install
   ```

3. Proje ana dizininde `.env.example` dosyasını referans alarak `.env` dosyasını oluşturun ve kendi Supabase bilgilerinizi girin:
   ```env
   EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_key
   ```

4. Uygulamayı başlatın:
   ```bash
   npx expo start
   ```
   Açılan QR kodu telefonunuzdaki **Expo Go** uygulamasıyla okutarak projeyi çalıştırabilirsiniz.