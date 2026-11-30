import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function UpgradePage() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error && error.name !== "AuthSessionMissingError") {
    throw new Error(`Unable to validate account: ${error.message}`);
  }

  redirect(user ? "/?upgrade=1" : "/?upgrade=login");
}
