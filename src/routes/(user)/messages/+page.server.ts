import { errorRef } from "#lib/server/supabase.server"
import { error, fail, redirect } from "@sveltejs/kit"

const MESSAGES_LISTED = 50

export const load = async ({ locals: { user, supabaseServer } }) => {
	if (!user) redirect(303, "/")

	const { data, error: err } = await supabaseServer
		.schema("info")
		.from("messages")
		.select("id, title, body, microcredits, created_at, read_at")
		.order("id", { ascending: false })
		.limit(MESSAGES_LISTED)
	if (err) error(500, errorRef("Could not load your messages", err))
	return { messages: data }
}

export const actions = {
	read: async ({ request, locals: { user, supabaseServer } }) => {
		if (!user) return fail(401, { message: "Sign in to read your messages." })
		const upTo = Number((await request.formData()).get("up_to"))
		if (!Number.isSafeInteger(upTo) || upTo < 1) return fail(400, { message: "Invalid message id." })

		const { error: err } = await supabaseServer.schema("info").rpc("read_messages", { p_up_to: upTo })
		if (err) return fail(500, { message: errorRef("Could not mark your messages read", err) })
		return { ok: true }
	}
}
