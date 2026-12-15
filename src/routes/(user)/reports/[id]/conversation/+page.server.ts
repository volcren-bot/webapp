import { errorRef } from "#lib/server/supabase.server"
import { UUID } from "#lib/utils"
import { error, fail, redirect } from "@sveltejs/kit"

const MAX_MESSAGE = 2000

const REFUSALS: Record<string, string> = {
	"54000": "You're sending messages too fast. Try again in a few minutes.",
	"42501": "This account can't send messages.",
	P0002: "That report wasn't found."
}

export const load = async ({ params, depends, locals: { user, supabaseServer } }) => {
	depends("app:conversation")
	if (!user) redirect(303, "/auth")
	if (!UUID.test(params.id)) error(404, "Report not found")

	const feedback = supabaseServer.schema("feedback")
	const [messages, unread] = await Promise.all([
		feedback.rpc("list_messages", { p_report: params.id }),
		feedback.from("report_unread").select("message_id").eq("report_id", params.id).maybeSingle()
	])
	if (messages.error) error(500, errorRef("Could not load the conversation", messages.error))
	if (unread.error) errorRef("Could not load the unread mark", unread.error)
	return { messages: messages.data, unreadMessage: unread.data?.message_id ?? null, maxMessage: MAX_MESSAGE }
}

export const actions = {
	send: async ({ request, params, locals: { user, supabaseServer } }) => {
		if (!user) return fail(401, { message: "You need to login." })
		if (!UUID.test(params.id)) return fail(404, { message: REFUSALS.P0002 })
		const body = String((await request.formData()).get("body") ?? "")
			.replace(/\r\n/g, "\n")
			.trim()
		if (!body) return fail(400, { message: "Write a message." })
		if (body.length > MAX_MESSAGE) return fail(400, { message: `Keep it under ${MAX_MESSAGE} characters.` })

		const { error: err } = await supabaseServer
			.schema("feedback")
			.rpc("post_message", { p_report: params.id, p_body: body })
		if (err?.code && REFUSALS[err.code]) return fail(400, { message: REFUSALS[err.code] })
		if (err) return fail(500, { message: errorRef("Could not send the message", err) })
		return { sent: true }
	},

	read: async ({ request, params, locals: { user, supabaseServer } }) => {
		if (!user) return fail(401, { message: "You need to login." })
		const upTo = Number((await request.formData()).get("up_to"))
		if (!UUID.test(params.id) || !Number.isSafeInteger(upTo) || upTo < 0)
			return fail(400, { message: "Invalid message id." })

		const { error: err } = await supabaseServer
			.schema("feedback")
			.from("report_unread")
			.delete()
			.eq("report_id", params.id)
			.eq("user_id", user.id)
			.lte("message_id", upTo)
		if (err) return fail(500, { message: errorRef("Could not mark the report read", err) })
		return { ok: true }
	}
}
