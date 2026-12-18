import { error, fail, redirect } from "@sveltejs/kit"
import { usernames } from "#lib/server/admin.server"
import { errorRef, requireAdmin, supabaseAdmin } from "#lib/server/supabase.server"

const MAX_REPLY = 4000

const messageId = (param: string) => {
	const id = Number(param)
	return Number.isSafeInteger(id) && id > 0 ? id : null
}

export const load = async ({ params, depends, locals }) => {
	depends("app:messages")
	const auth = await requireAdmin(locals)
	if ("status" in auth) redirect(303, auth.status === 401 ? "/auth" : "/")
	const id = messageId(params.id)
	if (!id) error(404, "Message not found")

	const { data, error: err } = await supabaseAdmin()
		.schema("info")
		.from("messages")
		.select(
			"id, user_id, sent_by, title, body, microcredits, created_at, read_at, conversation, closed_at, sender_unread, replies:message_replies(id, author_id, from_team, body, created_at)"
		)
		.eq("id", id)
		.order("id", { referencedTable: "message_replies", ascending: true })
		.maybeSingle()
	if (err) error(500, errorRef("Could not load the message", err))
	if (!data) error(404, "Message not found")

	const name = await usernames(
		[data.user_id, data.sent_by ?? [], data.replies.map((r) => r.author_id ?? [])].flat(2)
	)
	return {
		message: {
			...data,
			user: name(data.user_id),
			admin: data.sent_by ? name(data.sent_by) : null,
			replies: data.replies.map((r) => ({ ...r, author: r.author_id ? name(r.author_id) : null }))
		},
		unreadForMe: data.sent_by === auth.user.id ? data.sender_unread : null,
		maxReply: MAX_REPLY
	}
}

export const actions = {
	answer: async ({ request, params, locals }) => {
		const auth = await requireAdmin(locals)
		const body = String((await request.formData()).get("body") ?? "")
			.replace(/\r\n/g, "\n")
			.trim()
		if ("status" in auth) return fail(auth.status, { message: auth.message, body })
		const id = messageId(params.id)
		if (!id) return fail(404, { message: "Message not found.", body })
		if (!body || body.length > MAX_REPLY)
			return fail(400, { message: `The reply needs 1 to ${MAX_REPLY} characters.`, body })

		const { error: err } = await supabaseAdmin()
			.schema("info")
			.rpc("answer_message", { p_admin: auth.user.id, p_message: id, p_body: body })
		if (err?.code === "P0002") return fail(404, { message: "That message isn't a conversation.", body })
		if (err) return fail(500, { message: errorRef("Could not send the reply", err), body })
		return { ok: true }
	},

	close: async ({ request, params, locals }) => {
		const auth = await requireAdmin(locals)
		if ("status" in auth) return fail(auth.status, { message: auth.message })
		const id = messageId(params.id)
		if (!id) return fail(404, { message: "Message not found." })
		const closed = (await request.formData()).get("closed") === "true"

		const { error: err } = await supabaseAdmin()
			.schema("info")
			.rpc("close_conversation", { p_admin: auth.user.id, p_message: id, p_closed: closed })
		if (err?.code === "P0002") return fail(404, { message: "That message isn't a conversation." })
		if (err) return fail(500, { message: errorRef("Could not change the conversation", err) })
		return { ok: true }
	},

	read: async ({ request, params, locals }) => {
		const auth = await requireAdmin(locals)
		if ("status" in auth) return fail(auth.status, { message: auth.message })
		const id = messageId(params.id)
		const upTo = Number((await request.formData()).get("up_to"))
		if (!id || !Number.isSafeInteger(upTo) || upTo < 1) return fail(400, { message: "Invalid reply id." })

		const { error: err } = await supabaseAdmin()
			.schema("info")
			.rpc("read_replies", { p_admin: auth.user.id, p_message: id, p_up_to: upTo })
		if (err) return fail(500, { message: errorRef("Could not mark the replies read", err) })
		return { ok: true }
	}
}
