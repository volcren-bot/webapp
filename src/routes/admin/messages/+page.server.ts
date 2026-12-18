import { fail, redirect } from "@sveltejs/kit"
import { findUser, usernames } from "#lib/server/admin.server"
import { errorRef, requireAdmin, supabaseAdmin } from "#lib/server/supabase.server"
import { MICROCREDITS_PER_CREDIT } from "#lib/credits"

const TITLE_MAX = 100
const BODY_MAX = 4000
const CREDIT_AMOUNT = /^(\d{1,9})(?:[.,](\d{1,6}))?$/

const microcreditsOf = (text: string) => {
	const match = CREDIT_AMOUNT.exec(text)
	if (!match) return null
	return Number(match[1]) * MICROCREDITS_PER_CREDIT + Number((match[2] ?? "").padEnd(6, "0"))
}

export const load = async ({ locals }) => {
	const auth = await requireAdmin(locals)
	if ("status" in auth) redirect(303, auth.status === 401 ? "/auth" : "/")

	const { data } = await supabaseAdmin()
		.schema("info")
		.from("messages")
		.select(
			"id, user_id, sent_by, title, microcredits, created_at, read_at, conversation, closed_at, sender_unread, replies:message_replies(count)"
		)
		.order("activity", { ascending: false })
		.limit(50)

	const name = await usernames((data ?? []).flatMap((row) => [row.user_id, row.sent_by ?? []].flat()))
	return {
		messages: (data ?? []).map(({ replies, sender_unread, ...row }) => ({
			...row,
			replies: replies[0]?.count ?? 0,
			newReply: sender_unread !== null && row.sent_by === auth.user.id,
			user: name(row.user_id),
			admin: row.sent_by ? name(row.sent_by) : null
		}))
	}
}

export const actions = {
	send: async ({ request, locals }) => {
		const data = await request.formData()
		const title = String(data.get("title") ?? "").trim()
		const body = String(data.get("body") ?? "").trim()
		const creditText = String(data.get("credits") ?? "").trim()
		const conversation = data.get("conversation") === "on"
		const microcredits = creditText ? microcreditsOf(creditText) : 0
		const values = { user: String(data.get("user") ?? ""), title, body, credits: creditText, conversation }

		const auth = await requireAdmin(locals)
		if ("status" in auth) return fail(auth.status, { message: auth.message, values })

		if (!title || title.length > TITLE_MAX)
			return fail(400, { message: `The title needs 1 to ${TITLE_MAX} characters.`, values })
		if (!body || body.length > BODY_MAX)
			return fail(400, { message: `The message needs 1 to ${BODY_MAX} characters.`, values })
		if (microcredits === null)
			return fail(400, { message: "Enter the CREDIT as a number with at most six decimals.", values })

		const found = await findUser(values.user.trim())
		if ("status" in found) return fail(found.status, { message: found.message, values })
		const { target } = found

		const { error: err } = await supabaseAdmin().schema("info").rpc("send_message", {
			p_admin: auth.user.id,
			p_user: target.id,
			p_title: title,
			p_body: body,
			p_microcredits: microcredits,
			p_conversation: conversation
		})
		if (err) return fail(500, { message: errorRef("Could not send the message", err), values })

		return {
			ok: true,
			message: microcredits
				? `Sent to ${target.username} with ${microcredits / MICROCREDITS_PER_CREDIT} CREDIT.`
				: `Sent to ${target.username}.`
		}
	}
}
