import { redirect } from "@sveltejs/kit"
import { refError, requireAdmin, supabaseAdmin } from "#lib/server/supabase.server"

export const load = async ({ locals }) => {
	const auth = await requireAdmin(locals)
	if ("status" in auth) redirect(303, auth.status === 401 ? "/auth" : "/")

	const { data, error } = await supabaseAdmin()
		.schema("feedback")
		.rpc("script_scores")
		.order("average", { ascending: false, nullsFirst: false })
		.order("count", { ascending: false })
		.order("title")
	if (error) refError(500, "Could not load the ratings", error)

	return { scripts: data }
}
