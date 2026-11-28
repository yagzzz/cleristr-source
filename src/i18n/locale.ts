export const locales = ["tr", "en"] as const;
export type Locale = (typeof locales)[number];

export function normalizeLocale(value: unknown): Locale {
  return value === "en" ? "en" : "tr";
}

export const copy = {
  tr: {
    search: "Ara", account: "Hesabım", wishlist: "Favoriler", cart: "Sepet", shop: "Mağaza", signIn: "Giriş yap", signUp: "Kayıt ol", theme: "Tema", language: "Dil", themeLight: "Açık", themeDark: "Koyu", themeSystem: "Sistem", cookieTitle: "Çerez tercihlerin", cookieBody: "Gerekli tercihleri kullanıyoruz. Ölçüm ve pazarlama çerezleri yalnızca onayınla etkinleşir.", acceptAll: "Tümünü kabul et", rejectOptional: "Sadece gerekli", manage: "Ayarlar", savePreferences: "Tercihleri kaydet", cookieEssential: "Gerekli", cookieEssentialDescription: "Oturum, sepet ve tercihleri saklar.", cookieAnalytics: "Ölçüm", cookieAnalyticsDescription: "Site deneyimini anlamamıza yardımcı olur.", cookieMarketing: "Pazarlama", cookieMarketingDescription: "İzinli kampanya ölçümü için kullanılır.", feedback: "Geri bildirim", feedbackTitle: "Bu sayfa nasıl?", feedbackIdea: "Fikir", feedbackIssue: "Sorun", feedbackNote: "Kısa not", feedbackPlaceholder: "Ne iyi çalıştı, ne geliştirelim?", feedbackSuccess: "Teşekkürler, geri bildirimin kaydedildi.", feedbackFailure: "Geri bildirim kaydedilemedi.", feedbackSending: "Gönderiliyor", send: "Gönder", close: "Kapat",
  },
  en: {
    search: "Search", account: "Account", wishlist: "Wishlist", cart: "Cart", shop: "Shop", signIn: "Sign in", signUp: "Create account", theme: "Theme", language: "Language", themeLight: "Light", themeDark: "Dark", themeSystem: "System", cookieTitle: "Your cookie choices", cookieBody: "We use essential preferences. Analytics and marketing cookies are enabled only with your consent.", acceptAll: "Accept all", rejectOptional: "Essential only", manage: "Settings", savePreferences: "Save choices", cookieEssential: "Essential", cookieEssentialDescription: "Keeps your session, cart, and preferences.", cookieAnalytics: "Analytics", cookieAnalyticsDescription: "Helps us understand how the store is used.", cookieMarketing: "Marketing", cookieMarketingDescription: "Used for consented campaign measurement.", feedback: "Feedback", feedbackTitle: "How is this page?", feedbackIdea: "Idea", feedbackIssue: "Issue", feedbackNote: "Short note", feedbackPlaceholder: "What worked well? What should we improve?", feedbackSuccess: "Thanks, your feedback has been saved.", feedbackFailure: "Your feedback could not be saved.", feedbackSending: "Sending", send: "Send", close: "Close",
  },
} as const;

export type InterfaceCopy = (typeof copy)[Locale];

export const homeCopy = {
  tr: {
    heroLabel: "CLERIS karşılama görselleri", dropEyebrow: "Drop 001", dropTitle: "Rahat kalıp. Geniş paça.", dropVideo: "CLERIS Baggy eşofman altı ürün videosu", inspect: "Ürünü incele", newArrivals: "Yeni gelenler", seeAll: "Tümünü gör", soon: "Yakında", soonNote: "Yeni parçalar için çalışıyoruz.",
  },
  en: {
    heroLabel: "CLERIS welcome images", dropEyebrow: "Drop 001", dropTitle: "Relaxed fit. Wide leg.", dropVideo: "CLERIS Baggy sweatpants product video", inspect: "View product", newArrivals: "New arrivals", seeAll: "See all", soon: "Coming soon", soonNote: "We're working on new pieces.",
  },
} as const;
