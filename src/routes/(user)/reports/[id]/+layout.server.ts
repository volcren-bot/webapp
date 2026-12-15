import { errorRef } from "#lib/server/supabase.server"
import { UUID } from "#lib/utils"
import { error, redirect } from "@sveltejs/kit"

export const load = async ({ params, locals: { user, supabaseServer, getProfile } }) => {
	if (!user) redirect(303, "/auth")
	if (!UUID.test(params.id)) error(404, "Report not found")

	const feedback = supabaseServer.schema("feedback")
	const [listed, profile] = await Promise.all([
		feedback.rpc("list_reports", { p_id: params.id }).maybeSingle(),
		getProfile()
	])
	if (listed.error) error(500, errorRef("Could not load the report", listed.error))
	const report = listed.data
	if (!report) error(404, "Report not found")

	return { report, role: profile?.role ?? null }
}
