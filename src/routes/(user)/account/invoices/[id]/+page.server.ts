import { error, redirect } from "@sveltejs/kit"
import { refError } from "#lib/server/supabase.server"
import { UUID } from "#lib/utils"

export const load = async ({ params, locals: { supabaseServer, user } }) => {
	if (!user) redirect(303, "/auth")
	if (!UUID.test(params.id)) error(404, "Receipt not found")

	const { data: receipt, error: receiptError } = await supabaseServer
		.schema("payments")
		.from("payments")
		.select("id, provider_id, microcredits, bonus, amount, created_at, paid_at")
		.eq("id", params.id)
		.eq("user_id", user.id)
		.eq("status", "paid")
		.maybeSingle()
	if (receiptError) refError(500, "Could not load the receipt", receiptError)
	if (!receipt) error(404, "Receipt not found")

	return { receipt }
}
