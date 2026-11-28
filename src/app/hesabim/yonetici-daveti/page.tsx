import type { Metadata } from "next";
import { InviteAcceptance } from "./invite-acceptance";

export const metadata: Metadata = { title: "Yönetici daveti", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function InvitePage() {
  return (
    <main className="site-container max-w-xl py-10">
      <h1 className="mb-4 text-3xl font-black">Yönetici daveti</h1>
      <p className="mb-4">Hesabın için en az 12 karakterli, harf, rakam ve özel karakter içeren bir parola belirle.</p>
      <InviteAcceptance />
    </main>
  );
}
