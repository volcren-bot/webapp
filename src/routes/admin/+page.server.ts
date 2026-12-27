import { fail, redirect, type RequestEvent } from "@sveltejs/kit"
import { markStale } from "#lib/server/scripts.server"
import { adjustCredits, findUser, usernames } from "#lib/server/admin.server"
import { creditHistory, historyCursor } from "#lib/server/history.server"
import { errorRef, refError, requireAdmin, supabaseAdmin } from "#lib/server/supabase.server"
import { UUID } from "#lib/utils"

const HISTORY_PAGE = 100
const MAX_INVOICES = 100

async function findInspected(search: string) {
	const admin = supabaseAdmin()
	const profile = (column: "id" | "username", value: string) =>
		admin
			.schema("profiles")
			.from("profiles")
			.select("id, username, avatar, role, banned_at, created_at")
			.eq(column, value)
			.maybeSingle()

	const isUuid = UUID.test(search)
	const { data: found, error: profileError } = await profile(isUuid ? "id" : "username", search)
	if (profileError) refError(500, "Could not search users", profileError)
	if (found) return found

	const { data: payment, error: paymentError } = await admin
		.schema("payments")
		.from("payments")
		.select("user_id")
		.eq(isUuid ? "id" : "provider_id", search)
		.limit(1)
		.maybeSingle()
	if (paymentError) refError(500, "Could not search invoices", paymentError)
	if (!payment) return null

	const { data: payer, error: payerError } = await profile("id", payment.user_id)
	if (payerError) refError(500, "Could not load the user of the invoice", payerError)
	return payer
}

export const load = async ({ url, locals }) => {
	const auth = await requireAdmin(locals)
	if ("status" in auth) redirect(303, auth.status === 401 ? "/auth" : "/")

	const admin = supabaseAdmin()
	const [{ data: logins }, { data: bans }] = await Promise.all([
		admin
			.schema("profiles")
			.from("impersonations")
			.select("id, admin_id, user_id, created_at")
			.order("id", { ascending: false })
			.limit(50),
		admin
			.schema("profiles")
			.from("bans")
			.select("id, admin_id, user_id, banned, reason, created_at")
			.order("id", { ascending: false })
			.limit(50)
	])

	const name = await usernames(
		[...(logins ?? []), ...(bans ?? [])].flatMap((row) => [row.admin_id, row.user_id])
	)

	const search = (url.searchParams.get("user") ?? "").trim().slice(0, 64)
	let inspected = null
	if (search) {
		const found = await findInspected(search)
		if (found) {
			const before = historyCursor(url.searchParams.get("before"))
			const [{ data: account }, { data: auth }, { count: referrals }, invoices, history] = await Promise.all([
				admin
					.schema("payments")
					.from("accounts")
					.select("microcredits, bonus_microcredits, earnings")
					.eq("user_id", found.id)
					.maybeSingle(),
				admin.auth.admin.getUserById(found.id),
				admin
					.schema("payments")
					.from("referrals")
					.select("id", { count: "exact", head: true })
					.eq("referrer", found.id),
				admin
					.schema("payments")
					.from("payments")
					.select("id, provider_id, status, amount, microcredits, created_at, paid_at", { count: "exact" })
					.eq("user_id", found.id)
					.order("created_at", { ascending: false })
					.limit(MAX_INVOICES),
				creditHistory(admin, found.id, { limit: HISTORY_PAGE, before, granters: true })
			])
			if (invoices.error) refError(500, "Could not load the invoices", invoices.error)
			inspected = {
				...found,
				microcredits: account?.microcredits ?? 0,
				bonus: account?.bonus_microcredits ?? 0,
				earnings: account?.earnings ?? 0,
				referrals: referrals ?? 0,
				email: auth.user?.email ?? null,
				invoices: invoices.data,
				invoiceCount: invoices.count ?? invoices.data.length,
				history: history.lines,
				historyFrom: before,
				historyMore: history.more
			}
		}
	}

	return {
		search,
		inspected,
		impersonations: (logins ?? []).map((row) => ({
			...row,
			user: name(row.user_id),
			admin: name(row.admin_id)
		})),
		bans: (bans ?? []).map((row) => ({ ...row, user: name(row.user_id), admin: name(row.admin_id) }))
	}
}

// Auth takes a duration, not "forever"
const BAN_DURATION = "876000h"

/** The database ban (profiles.set_banned) decides what the account can do; the Auth ban on top blocks sign-in and is reapplied on repeats to retry failures. */
async function setBanned(banned: boolean, { request, locals }: RequestEvent) {
	const auth = await requireAdmin(locals)
	if ("status" in auth) return fail(auth.status, { message: auth.message, ban: true })
	const { user } = auth

	const data = await request.formData()
	const reason = String(data.get("reason") ?? "").trim()
	if (!reason) return fail(400, { message: "A reason is required.", ban: true })
	if (reason.length > 500) return fail(400, { message: "Keep the reason under 500 characters.", ban: true })

	const found = await findUser(String(data.get("user") ?? "").trim())
	if ("status" in found) return fail(found.status, { message: found.message, ban: true })
	const { target } = found

	const admin = supabaseAdmin()
	const { data: changed, error: err } = await admin.schema("profiles").rpc("set_banned", {
		p_admin: user.id,
		p_user: target.id,
		p_banned: banned,
		p_reason: reason
	})
	if (err?.code === "42501") return fail(403, { message: "Administrators can't be banned.", ban: true })
	if (err) return fail(500, { message: errorRef("Could not record the ban", err), ban: true })
	// A banned author's scripts stop being public
	markStale()

	const { error: authErr } = await admin.auth.admin.updateUserById(target.id, {
		ban_duration: banned ? BAN_DURATION : "none"
	})
	if (authErr) {
		const message = banned
			? `${target.username} is banned, but could not be blocked from signing in. Ban again to retry`
			: `${target.username} is unbanned, but is still blocked from signing in. Unban again to retry`
		return fail(500, { message: errorRef(message, authErr), ban: true })
	}

	console.log(`Admin ${user.id} ${banned ? "banned" : "unbanned"} ${target.id}`)
	const verb = banned ? "banned" : "unbanned"
	return {
		message: changed ? `Done: ${target.username} is ${verb}.` : `${target.username} was already ${verb}.`,
		ok: true,
		ban: true
	}
}

export const actions = {
	ban: (event) => setBanned(true, event),
	unban: (event) => setBanned(false, event),
	adjust: adjustCredits,

	// Signs this browser in as another user, replacing the admin's own session
	impersonate: async ({ request, locals }) => {
		const auth = await requireAdmin(locals)
		if ("status" in auth) return fail(auth.status, { message: auth.message, login: true })
		const { user } = auth

		const data = await request.formData()
		const userId = String(data.get("user") ?? "").trim()
		if (!UUID.test(userId)) return fail(400, { message: "Enter a valid user UUID.", login: true })

		const admin = supabaseAdmin()
		// Recorded before the login exists so an unrecordable impersonation doesn't happen; the database also refuses administrators as targets.
		const { error: logErr } = await admin
			.schema("profiles")
			.rpc("log_impersonation", { p_admin: user.id, p_user: userId })
		if (logErr?.code === "42501") {
			return fail(403, { message: "Administrators can't be impersonated.", login: true })
		}
		if (logErr?.code === "P0002") return fail(404, { message: "No user with that UUID.", login: true })
		if (logErr) return fail(500, { message: errorRef("Could not record the login", logErr), login: true })

		const { data: target, error: lookup } = await admin.auth.admin.getUserById(userId)
		if (lookup || !target.user?.email) {
			return fail(404, { message: "No user with that UUID and an email.", login: true })
		}

		const { data: link, error: linkErr } = await admin.auth.admin.generateLink({
			type: "magiclink",
			email: target.user.email
		})
		if (linkErr) return fail(500, { message: errorRef("Could not create the login", linkErr), login: true })

		const { error: otpErr } = await locals.supabaseServer.auth.verifyOtp({
			token_hash: link.properties.hashed_token,
			type: "magiclink"
		})
		if (otpErr) return fail(500, { message: errorRef("Could not log in as the user", otpErr), login: true })

		console.log(`Admin ${user.id} logged in as ${userId}`)
		locals.resetSession()
		redirect(303, "/")
	}
}
