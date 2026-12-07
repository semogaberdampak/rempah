import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";

export default async function HomePage() {
  const auth = await getAuth();
  redirect(auth ? "/dashboard" : "/login");
}
