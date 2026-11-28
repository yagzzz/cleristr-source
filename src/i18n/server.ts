import "server-only";
import { cookies } from "next/headers";
import { dictionary } from "./dictionary";
import { normalizeLocale } from "./locale";

export async function getLocale() {
  return normalizeLocale((await cookies()).get("cleris_locale")?.value);
}

export async function getT() {
  return dictionary[await getLocale()];
}
