# RESET — Personal Life OS

RESET, kişisel dönüşüm programı, alışkanlıklar ve günlük ölçümler için Türkçe bir web uygulamasıdır. Takip tanımları kullanıcıya aittir. Geçerlilik tarihi olan hedefler, geçmiş performansın yeni hedeflerle yeniden hesaplanmasını önler.

## Yerel geliştirme

Node.js 22 veya üstü, npm ve Supabase CLI için çalışan Docker gerekir.

```bash
npm ci
npx supabase start
cp .env.example .env.local
npm run dev
```

Supabase çıktısındaki yerel API URL’sini, publishable key ve secret key değerlerini `.env.local` içine gir. Yerel Studio’da **Authentication → Users → Add user** ile onaylı bir hesap oluştur. Girişten sonra kurulum sihirbazı açılır. Başlangıçta genel kayıt kapalıdır.

Backend kurmadan sentetik çalışma alanını incelemek için `RESET_ENABLE_DEMO=1 npm run dev` komutunu kullan ve `/demo` yolunu aç. Örnek çalışma alanında değişiklikler sayfa belleğinde tutulur.

## Doğrulama

```bash
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Varsayılan Playwright doğrulaması örnek çalışma alanını ve yetkisiz erişimi kullanır. Bir Supabase örneği yapılandırıldığında, test hesabı senaryoları `RESET_TEST_SUPABASE_URL`, `RESET_TEST_SUPABASE_PUBLISHABLE_KEY` ve `RESET_TEST_SUPABASE_SECRET_KEY` ile etkinleşir. Bunları yalnızca yalıtılmış test projesi için kullan. SQL testi, migration, iki kullanıcı arasındaki RLS ve Storage yol politikalarını gömülü PostgreSQL üzerinde sınar.

[Ürün kapsamı](docs/PRODUCT_SPEC.md) · [Mimari](docs/ARCHITECTURE.md) · [Veritabanı](docs/DATABASE.md) · [Geliştirme planı](docs/DEVELOPMENT_PLAN.md) · [Dağıtım](docs/DEPLOYMENT.md)

Özel dosya akışını doğrulamak için test Supabase projesinde migration’ları uygula ve uygulamayı aynı projeye bağla. Ardından aynı test anahtarlarıyla `RESET_TEST_STORAGE=1 npm run test:e2e` çalıştır. Test, yalıtılmış geçici hesaplar oluşturur ve test sonunda kaldırır.
