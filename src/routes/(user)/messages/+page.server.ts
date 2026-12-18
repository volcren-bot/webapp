import { errorRef } from "#lib/server/supabase.server"
import { error, fail, redirect } from "@sveltejs/kit"

const MESSAGES_LISTED = 50
const MAX_REPLY = 4000

const REFUSALS: Record<string, string> = {
	P0002: "That message takes no replies.",
	"55000": "This conversation is closed.",
	"54000": "You're replying too fast, or the conversation is full. Try again later.",
	"42501": "This account can't reply."
}

export const load = async ({ depends, locals: { user, supabaseServer } }) => {
	depends("app:messages")
	if (!user) redirect(303, "/")

	const { data, error: err } = await supabaseServer
		.schema("info")
		.from("messages")
		.select(
			"id, title, body, microcredits, created_at, read_at, conversation, closed_at, activity, replies:message_replies(id, from_team, body, created_at)"
		)
		.order("activity", { ascending: false })
		.order("id", { referencedTable: "message_replies", ascending: true })
		.limit(MESSAGES_LISTED)
	if (err) error(500, errorRef("Could not load your messages", err))
	return { messages: data, maxReply: MAX_REPLY }
}

export const actions = {
	read: async ({ request, locals: { user, supabaseServer } }) => {
		if (!user) return fail(401, { message: "Sign in to read your messages." })
		const upTo = Number((await request.formData()).get("up_to"))
		if (!Number.isSafeInteger(upTo) || upTo < 1) return fail(400, { message: "Invalid message id." })

		const { error: err } = await supabaseServer.schema("info").rpc("read_messages", { p_up_to: upTo })
		if (err) return fail(500, { message: errorRef("Could not mark your messages read", err) })
		return { ok: true }
	},

	reply: async ({ request, locals: { user, supabaseServer } }) => {
		const data = await request.formData()
		const message = Number(data.get("message"))
		const body = String(data.get("body") ?? "")
			.replace(/\r\n/g, "\n")
			.trim()
		if (!user) return fail(401, { message: "Sign in to reply.", to: message, body })
		if (!Number.isSafeInteger(message) || message < 1)
			return fail(400, { message: "Invalid message id.", to: message, body })
		if (!body) return fail(400, { message: "Write a reply.", to: message, body })
		if (body.length > MAX_REPLY)
			return fail(400, { message: `Keep it under ${MAX_REPLY} characters.`, to: message, body })

		const { error: err } = await supabaseServer
			.schema("info")
			.rpc("reply_message", { p_message: message, p_body: body })
		if (err?.code && REFUSALS[err.code]) return fail(400, { message: REFUSALS[err.code], to: message, body })
		if (err) return fail(500, { message: errorRef("Could not send the reply", err), to: message, body })
		return { sent: message }
	}
}
