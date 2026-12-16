import { redirect } from "@sveltejs/kit"
import { usernames } from "#lib/server/admin.server"
import { refError, requireAdmin, supabaseAdmin } from "#lib/server/supabase.server"

export const load = async ({ locals }) => {
	const auth = await requireAdmin(locals)
	if ("status" in auth) redirect(303, auth.status === 401 ? "/auth" : "/")

	const payments = supabaseAdmin().schema("payments")
	const [summary, recent] = await Promise.all([
		payments.rpc("payment_summary").order("month", { ascending: false, nullsFirst: true }),
		payments
			.from("payments")
			.select("id, user_id, provider, amount, microcredits, paid_at")
			.eq("status", "paid")
			.order("paid_at", { ascending: false })
			.limit(50)
	])
	if (summary.error || recent.error)
		refError(500, "Could not load the payments", summary.error ?? recent.error)

	const name = await usernames(recent.data.map((row) => row.user_id))
	return {
		total: summary.data.find((row) => row.month === null),
		months: summary.data.filter((row) => row.month !== null),
		recent: recent.data.map((row) => ({ ...row, user: name(row.user_id) }))
	}
}
