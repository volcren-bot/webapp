import { fail, type RequestEvent } from "@sveltejs/kit"
import { errorRef, requireAdmin, supabaseAdmin, type Refusal } from "#lib/server/supabase.server"
import { parseCredits } from "#lib/credits"
import { formatCredits, localeFrom, UUID } from "#lib/utils"

export async function findUser(
	userId: string
): Promise<Refusal | { target: { id: string; username: string } }> {
	if (!UUID.test(userId)) return { status: 400, message: "Enter a valid user UUID." }
	const { data, error: err } = await supabaseAdmin()
		.schema("profiles")
		.from("profiles")
		.select("id, username")
		.eq("id", userId)
		.maybeSingle()
	if (err) return { status: 500, message: errorRef("Could not look up the user", err) }
	if (!data) return { status: 404, message: `No user with the UUID ${userId}.` }
	return { target: data }
}

export async function usernames(ids: Iterable<string>): Promise<(id: string) => string> {
	const unique = [...new Set(ids)]
	const { data } = unique.length
		? await supabaseAdmin().schema("profiles").from("profiles").select("id, username").in("id", unique)
		: { data: [] }
	const names = new Map((data ?? []).map((p) => [p.id, p.username]))
	return (id) => names.get(id) ?? id
}

export async function adjustCredits({ request, locals }: RequestEvent) {
	const auth = await requireAdmin(locals)
	if ("status" in auth) return fail(auth.status, { message: auth.message, adjust: true })

	const data = await request.formData()
	const amount = parseCredits(String(data.get("credits") ?? ""))
	const note = String(data.get("note") ?? "").trim()
	if (!amount) {
		return fail(400, {
			message: "Enter the CREDIT as a number other than 0 with at most six decimals.",
			adjust: true
		})
	}
	if (!note) return fail(400, { message: "A note is required.", adjust: true })

	const found = await findUser(String(data.get("user") ?? "").trim())
	if ("status" in found) return fail(found.status, { message: found.message, adjust: true })
	const { target } = found

	const { data: balance, error: err } = await supabaseAdmin().schema("payments").rpc("adjust_credits", {
		p_admin: auth.user.id,
		p_user: target.id,
		p_amount: amount,
		p_note: note
	})
	// 23514 is the account check: removing more credits than the user has
	if (err?.code === "23514")
		return fail(400, { message: `${target.username} doesn't have that much CREDIT.`, adjust: true })
	if (err) return fail(500, { message: errorRef("Could not adjust the CREDIT", err), adjust: true })

	return {
		message: `Done: ${target.username} now has ${formatCredits(balance, localeFrom(request), true)}.`,
		ok: true,
		adjust: true
	}
}
