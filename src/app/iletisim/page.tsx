import type { Metadata } from "next";
import { getLocale } from "@/i18n/server";
import { ContactForm } from "./contact-form";

const copy = {
  tr: {
    title: "İletişim", intro: "Siparişler, ürünler veya iş birlikleri hakkında bize yaz.",
    general: "Genel iletişim", support: "Destek", phone: "Telefon", faq: "Sıkça sorulan sorular", form: "Destek talebi",
    questions: [
      ["Siparişimi nasıl takip ederim?", "Hesabındaki sipariş ayrıntılarını ve sipariş e-postanı kontrol et. Takip bilgini bulamazsan sipariş numaranla bize yaz."],
      ["İade veya değişim için ne yapmalıyım?", "Sipariş numaranı ve talebini destek formundan ilet. Siparişine uygun adımları e-posta ile paylaşalım."],
      ["Beden seçerken nereden bilgi alırım?", "Ürün sayfasındaki ölçüleri kontrol et. Kararsızsan ürün adını yazarak bize ulaş."],
      ["Hesabıma giremiyorum, ne yapabilirim?", "Giriş ekranındaki şifre yenileme seçeneğini kullan. E-postayı göremiyorsan spam klasörünü kontrol et veya desteğe yaz."],
    ],
  },
  en: {
    title: "Contact", intro: "Get in touch about orders, products, or collaborations.",
    general: "General inquiries", support: "Support", phone: "Phone", faq: "Frequently asked questions", form: "Support request",
    questions: [
      ["How do I track my order?", "Check the order details in your account and your order email. If you can't find tracking information, contact us with your order number."],
      ["How do I request a return or exchange?", "Send your order number and request using the support form. We'll email the steps for your order."],
      ["How do I pick a size?", "Check the measurements on the product page. If you're unsure, contact us with the product name."],
      ["What if I can't sign in?", "Use the password reset option on the sign-in page. If the email doesn't arrive, check spam or contact support."],
    ],
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const { title, intro } = copy[await getLocale()];
  return { title: `${title} | CLERIS`, description: intro };
}

export default async function ContactPage() {
  const locale = await getLocale();
  const t = copy[locale];
  return (
    <main className="site-container py-14 md:py-24">
      <header className="mb-12 border-b border-current/20 pb-8">
        <h1 className="text-5xl font-black uppercase tracking-tight md:text-7xl">{t.title}</h1>
        <p className="mt-3 text-lg">{t.intro}</p>
      </header>
      <div className="grid gap-14 lg:grid-cols-2">
        <div className="grid content-start gap-10">
          <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-3">
            <dt className="font-semibold">{t.general}</dt><dd><a className="underline" href="mailto:info@cleristr.com">info@cleristr.com</a></dd>
            <dt className="font-semibold">{t.support}</dt><dd><a className="underline" href="mailto:destek@cleristr.com">destek@cleristr.com</a></dd>
            <dt className="font-semibold">{t.phone}</dt><dd />
          </dl>
          <section aria-labelledby="faq-title">
            <h2 id="faq-title" className="mb-4 text-2xl font-black">{t.faq}</h2>
            {t.questions.map(([question, answer]) => (
              <details key={question} className="border-t border-current/20 py-3">
                <summary className="cursor-pointer font-semibold">{question}</summary>
                <p className="mt-2 text-sm leading-relaxed">{answer}</p>
              </details>
            ))}
          </section>
        </div>
        <section aria-labelledby="form-title">
          <h2 id="form-title" className="mb-4 text-2xl font-black">{t.form}</h2>
          <ContactForm locale={locale} />
        </section>
      </div>
    </main>
  );
}
