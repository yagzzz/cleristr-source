import type { Locale } from "./locale";

// Sunucu işlemlerinin (giriş, kayıt, şifre, ödeme) Türkçe mesajlarının İngilizce karşılıkları.
// Mesajlar kaynağında Türkçe üretilir; kullanıcıya dönmeden önce seçili dile çevrilir.
const EN: Record<string, string> = {
  "Geçerli bir e-posta adresi girin.": "Enter a valid email address.",
  "Ad en az 2 karakter olmalı.": "First name must be at least 2 characters.",
  "Soyad en az 2 karakter olmalı.": "Last name must be at least 2 characters.",
  "Telefon numarası 5 ile başlayan 10 haneli olmalı.": "Phone number must be 10 digits starting with 5.",
  "Üyelik sözleşmesini ve KVKK aydınlatma metnini kabul etmelisiniz.": "You must accept the membership agreement and the KVKK notice.",
  "Şifrenizi girin.": "Enter your password.",
  "Bu e-posta ile zaten bir hesap bulunuyor. Giriş yapmayı deneyin.": "An account with this email already exists. Try signing in.",
  "Hesap oluşturuldu. Giriş yapmadan önce e-posta adresinizi doğrulayın.": "Account created. Verify your email before signing in.",
  "Hesap oluşturuldu. Şifrenizle giriş yapabilirsiniz. E-posta adresiniz henüz doğrulanmadı.": "Account created. You can sign in with your password. Your email is not verified yet.",
  "Hesap oluşturuldu. Doğrulama e-postası gönderilemedi. Giriş ekranından tekrar isteyebilirsiniz.": "Account created. The verification email could not be sent. Try again from the sign-in page.",
  "Doğrulama e-postası yeniden gönderildi. Gelen kutunuzu kontrol edin.": "Verification email sent again. Check your inbox.",
  "Doğrulama e-postası gönderilemedi. Biraz sonra tekrar giriş yapmayı deneyin.": "The verification email could not be sent. Try signing in again shortly.",
  "Şifre yenileme e-postası şu anda kullanılamıyor.": "Password reset email is currently unavailable.",
  "E-posta veya şifre hatalı.": "Incorrect email or password.",
  "Giriş yapmadan önce e-posta adresinizi doğrulayın.": "Verify your email before signing in.",
  "Bu hesap şu anda kullanılamıyor.": "This account is currently unavailable.",
  "Bu adresle bir hesap varsa şifre yenileme bağlantısı gönderildi.": "If an account exists for this address, a reset link has been sent.",
  "Güvenlik nedeniyle daha sonra tekrar deneyin.": "For security reasons, please try again later.",
  "Şifre yenileme bilgileri geçersiz.": "The password reset details are invalid.",
  "Şifre yenileme bağlantısı geçersiz veya süresi dolmuş.": "The password reset link is invalid or has expired.",
  "Şifreniz yenilendi. Güvenlik için tüm oturumlar kapatıldı; yeni şifrenizle giriş yapın.": "Your password has been reset. All sessions were signed out for security; sign in with your new password.",
  "Şifre en az 12 karakter olmalı.": "Password must be at least 12 characters.",
  "Şifre en fazla 128 karakter olabilir.": "Password can be at most 128 characters.",
  "Şifre en az bir harf içermeli.": "Password must contain at least one letter.",
  "Şifre en az bir rakam içermeli.": "Password must contain at least one number.",
  "Şifre en az bir özel karakter içermeli.": "Password must contain at least one special character.",
  "Şifre yenileme bağlantısı geçersiz.": "The password reset link is invalid.",
  "Şifreler eşleşmiyor.": "Passwords do not match.",
  "Çok fazla deneme. Lütfen daha sonra tekrar deneyin.": "Too many attempts. Please try again later.",
  "Satın almak için giriş yapın.": "Sign in to make a purchase.",
  "İstek çok büyük.": "The request is too large.",
  "Çok fazla deneme yapıldı. Lütfen daha sonra yeniden deneyin.": "Too many attempts. Please try again later.",
  "Ödeme şu anda başlatılamadı. Sepeti kontrol edip yeniden deneyin.": "Payment couldn't be started. Check your cart and try again.",
  "Çok fazla geri bildirim gönderildi. Lütfen daha sonra tekrar deneyin.": "Too much feedback sent. Please try again later.",
  "Geri bildirim kaydedilemedi.": "Feedback couldn't be saved.",
};

export function localizeMessage(text: string, locale: Locale) {
  return locale === "en" ? (EN[text] ?? text) : text;
}

export function localizeFormState<T extends { message?: string; errors?: Record<string, string[]> }>(state: T, locale: Locale): T {
  if (locale !== "en") return state;
  return {
    ...state,
    message: state.message ? localizeMessage(state.message, locale) : state.message,
    errors: state.errors
      ? Object.fromEntries(Object.entries(state.errors).map(([field, messages]) => [field, messages.map((message) => localizeMessage(message, locale))]))
      : state.errors,
  };
}
