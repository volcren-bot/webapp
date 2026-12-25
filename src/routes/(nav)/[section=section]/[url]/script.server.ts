import { fail, redirect, type RequestEvent } from "@sveltejs/kit"
import type { Section } from "#lib/sections"
import { errorRef } from "#lib/server/supabase.server"
import { UUID } from "#lib/utils"

export async function scriptIdAt(supabase: App.Locals["supabaseServer"], url: string) {
	const { data } = await supabase.schema("scripts").from("scripts").select("id").eq("url", url).maybeSingle()
	return data?.id ?? null
}

export async function revokeGrant({
	request,
	params,
	locals: { user, supabaseServer }
}: RequestEvent<{ section: Section; url: string }>) {
	if (!user) return fail(401, { grantError: "You need to login." })
	const userId = String((await request.formData()).get("user") ?? "")
	if (!UUID.test(userId)) return fail(404, { grantError: "Nothing to remove." })
	const scriptId = await scriptIdAt(supabaseServer, params.url)
	if (!scriptId) return fail(404, { grantError: "Script not found." })

	const { data, error: err } = await supabaseServer
		.schema("scripts")
		.from("grants")
		.delete()
		.eq("script_id", scriptId)
		.eq("user_id", userId)
		.select("user_id")
	if (err) return fail(500, { grantError: errorRef("Could not remove the access", err) })
	if (!data.length) return fail(404, { grantError: "Nothing to remove." })

	if (userId === user.id && !(await scriptIdAt(supabaseServer, params.url)))
		redirect(303, `/${params.section}`)
	return { grantMessage: "Access removed." }
}
