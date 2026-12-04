import { getAuthenticatedCustomer } from "@/app/account/_lib/get-customer";
import {
  AddressManager,
  type SavedAddress,
} from "@/components/account/address-manager";

export default async function AddressesPage() {
  const { supabase, profile } = await getAuthenticatedCustomer(
    "/account/addresses"
  );

  const { data: addresses } = await supabase
    .from("addresses")
    .select(
      "id, recipient, phone, line1, line2, city, state, postal_code, country, is_default, created_at"
    )
    .eq("user_id", profile.id)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: false });

  return (
    <AddressManager initialAddresses={(addresses ?? []) as SavedAddress[]} />
  );
}
