import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { Field, Select } from "../../fields";
import { getAdminViewer } from "../../viewer";
import { updateAccount } from "../actions";

export default async function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await getAdminViewer("customers.read");
  const { id } = await params;
  const [account] = await db.select({ id: users.id, email: users.email, firstName: users.firstName, lastName: users.lastName,
    role: users.role, status: users.status }).from(users).where(eq(users.id, id)).limit(1);
  if (!account) notFound();
  const editable = user.role === "owner" && account.role !== "owner" && ["active", "suspended"].includes(account.status);
  return <main className="site-container py-8">
    <Link href="/admin/users" className="underline">Kullanıcılar</Link>
    <h1 className="my-4 break-all text-3xl font-black">{account.email}</h1>
    <p>{account.role} · {account.status}</p>
    {editable ? <form action={updateAccount} className="mt-6 grid max-w-xl gap-4">
      <input type="hidden" name="id" value={id} />
      <Field label="Ad" name="firstName" defaultValue={account.firstName ?? ""} maxLength={80} />
      <Field label="Soyad" name="lastName" defaultValue={account.lastName ?? ""} maxLength={80} />
      <Select label="Hesap durumu" name="status" defaultValue={account.status}>
        <option value="active">Aktif</option><option value="suspended">Askıya al</option>
      </Select>
      <button className="primary-button justify-self-start">Kullanıcıyı kaydet</button>
    </form> : <p className="mt-4">{[account.firstName, account.lastName].filter(Boolean).join(" ")}</p>}
    {user.role === "owner" && account.role !== "owner" && <Link className="mt-6 inline-block underline" href="/admin/access">Rol ve izinleri yönet</Link>}
  </main>;
}
