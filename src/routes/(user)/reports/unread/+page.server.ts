import { reportPath } from "#lib/feedback"
import { errorRef } from "#lib/server/supabase.server"
import { error, redirect } from "@sveltejs/kit"

export const load = async ({ locals: { user, supabaseServer } }) => {
	if (!user) redirect(303, "/auth")

	const { data, error: err } = await supabaseServer.schema("feedback").rpc("list_reports", { p_unread: true })
	if (err) error(500, errorRef("Could not list the unread reports", err))
	if (data.length === 1) redirect(303, reportPath(data[0]))
	return { reports: data }
}
