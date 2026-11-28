WITH bundled(id, storage_key, url, type, mime_type, original_name, title, size_bytes) AS (VALUES
  ('builtin_brand_cleris-anim-black_webp', 'brand/cleris-anim-black.webp', '/media/brand/cleris-anim-black.webp', 'image', 'image/webp', 'cleris-anim-black.webp', 'Cleris siyah hareketli logo', 113586),
  ('builtin_brand_cleris-anim-white_webp', 'brand/cleris-anim-white.webp', '/media/brand/cleris-anim-white.webp', 'image', 'image/webp', 'cleris-anim-white.webp', 'Cleris beyaz hareketli logo', 120650),
  ('builtin_brand_cleris-black_webp', 'brand/cleris-black.webp', '/media/brand/cleris-black.webp', 'image', 'image/webp', 'cleris-black.webp', 'Cleris siyah logo', 23966),
  ('builtin_brand_cleris-white_webp', 'brand/cleris-white.webp', '/media/brand/cleris-white.webp', 'image', 'image/webp', 'cleris-white.webp', 'Cleris beyaz logo', 10592),
  ('builtin_brand_hero-drop001-graffiti_webp', 'brand/hero-drop001-graffiti.webp', '/media/brand/hero-drop001-graffiti.webp', 'image', 'image/webp', 'hero-drop001-graffiti.webp', 'Drop 001 graffiti', 194616),
  ('builtin_hero_intro-desktop-poster_jpg', 'hero/intro-desktop-poster.jpg', '/media/hero/intro-desktop-poster.jpg', 'image', 'image/jpeg', 'intro-desktop-poster.jpg', 'Masaüstü giriş kapak görseli', 30103),
  ('builtin_hero_intro-desktop_mp4', 'hero/intro-desktop.mp4', '/media/hero/intro-desktop.mp4', 'video', 'video/mp4', 'intro-desktop.mp4', 'Masaüstü giriş videosu (MP4)', 537658),
  ('builtin_hero_intro-desktop_webm', 'hero/intro-desktop.webm', '/media/hero/intro-desktop.webm', 'video', 'video/webm', 'intro-desktop.webm', 'Masaüstü giriş videosu (WebM)', 323470),
  ('builtin_hero_intro-mobile-poster_jpg', 'hero/intro-mobile-poster.jpg', '/media/hero/intro-mobile-poster.jpg', 'image', 'image/jpeg', 'intro-mobile-poster.jpg', 'Mobil giriş kapak görseli', 23843),
  ('builtin_hero_intro-mobile_mp4', 'hero/intro-mobile.mp4', '/media/hero/intro-mobile.mp4', 'video', 'video/mp4', 'intro-mobile.mp4', 'Mobil giriş videosu (MP4)', 395554),
  ('builtin_hero_intro-mobile_webm', 'hero/intro-mobile.webm', '/media/hero/intro-mobile.webm', 'video', 'video/webm', 'intro-mobile.webm', 'Mobil giriş videosu (WebM)', 254854),
  ('builtin_products_baggy-esofman_webp', 'products/baggy-esofman.webp', '/media/products/baggy-esofman.webp', 'image', 'image/webp', 'baggy-esofman.webp', 'Baggy eşofman ürün görseli', 18268),
  ('builtin_reels_0221-poster_jpg', 'reels/0221-poster.jpg', '/media/reels/0221-poster.jpg', 'image', 'image/jpeg', '0221-poster.jpg', 'Baggy Reels 01 kapak görseli', 111337),
  ('builtin_reels_0223-poster_jpg', 'reels/0223-poster.jpg', '/media/reels/0223-poster.jpg', 'image', 'image/jpeg', '0223-poster.jpg', 'Baggy Reels 02 kapak görseli', 96301)
)
INSERT INTO media_assets
  (id, storage_key, url, type, mime_type, original_name, title, size_bytes, created_at, updated_at)
SELECT id, storage_key, url, type, mime_type, original_name, title, size_bytes,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM bundled
WHERE NOT EXISTS (SELECT 1 FROM media_assets AS current WHERE current.url = bundled.url OR current.storage_key = bundled.storage_key)
ON CONFLICT DO NOTHING;
