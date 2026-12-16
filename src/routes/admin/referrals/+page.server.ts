import { redirect } from "@sveltejs/kit"
import { usernames } from "#lib/server/admin.server"
import { refError, requireAdmin, supabaseAdmin } from "#lib/server/supabase.server"

const TOP_REFERRERS = 50

export const load = async ({ locals }) => {
	const auth = await requireAdmin(locals)
	if ("status" in auth) redirect(303, auth.status === 401 ? "/auth" : "/")

	const payments = supabaseAdmin().schema("payments")
	const [summary, recent] = await Promise.all([
		payments
			.rpc("referral_summary")
			.order("invited", { ascending: false })
			.order("earned", { ascending: false })
			.limit(TOP_REFERRERS + 1),
		payments
			.from("referrals")
			.select("id, referrer, invitee, eligible, runtime_scripts, topped_up, earned, created_at")
			.order("created_at", { ascending: false })
			.limit(50)
	])
	if (summary.error || recent.error)
		refError(500, "Could not load the referrals", summary.error ?? recent.error)

	const referrers = summary.data.filter((row) => row.referrer !== null)
	const name = await usernames([
		...referrers.map((row) => row.referrer),
		...recent.data.flatMap((row) => [row.referrer, row.invitee])
	])
	return {
		total: summary.data.find((row) => row.referrer === null),
		referrers: referrers.map((row) => ({ ...row, user: name(row.referrer) })),
		recent: recent.data.map(({ runtime_scripts, ...row }) => ({
			...row,
			scripts: runtime_scripts.length,
			inviter: name(row.referrer),
			user: name(row.invitee)
		}))
	}
}
