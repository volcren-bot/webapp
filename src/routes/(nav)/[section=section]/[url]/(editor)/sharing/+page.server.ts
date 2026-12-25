import { fail } from "@sveltejs/kit"
import { errorRef } from "#lib/server/supabase.server"
import { hasAcceptedTerms } from "#lib/server/terms.server"
import { UUID } from "#lib/utils"
import { revokeGrant, scriptIdAt } from "../../script.server"

const MAX_CODE_DAYS = 30

export const load = async ({ parent, locals: { supabaseServer, user } }) => {
	const { script } = await parent()
	const scripts = supabaseServer.schema("scripts")
	const [codes, grantees, termsAccepted] = await Promise.all([
		scripts
			.from("share_codes")
			.select("id, created_at, expires_at")
			.eq("script_id", script.id)
			.is("redeemed_at", null)
			.gt("expires_at", new Date().toISOString())
			.order("expires_at"),
		scripts.rpc("list_grantees", { p_script: script.id }),
		user ? hasAcceptedTerms(supabaseServer, user.id) : true
	])
	return {
		codes: codes.data ?? [],
		grantees: (grantees.data ?? []).map((g) => ({
			userId: g.user_id,
			username: g.username,
			grantedAt: g.granted_at
		})),
		termsAccepted
	}
}

export const actions = {
	createCode: async ({ request, params, locals: { user, supabaseServer } }) => {
		if (!user) return fail(401, { codeError: "You need to login." })
		const days = Number((await request.formData()).get("days"))
		if (!Number.isInteger(days) || days < 1 || days > MAX_CODE_DAYS)
			return fail(400, { codeError: `Pick an expiry between 1 and ${MAX_CODE_DAYS} days.` })

		const scriptId = await scriptIdAt(supabaseServer, params.url)
		if (!scriptId) return fail(404, { codeError: "Script not found." })

		const expires = new Date(Date.now() + days * 86_400_000 - 60_000)
		const { data, error: err } = await supabaseServer.schema("scripts").rpc("create_share_code", {
			p_script: scriptId,
			p_expires_at: expires.toISOString()
		})
		if (err?.code === "42501")
			return fail(403, {
				codeError: "You can't create codes for this script. Accept the current terms first."
			})
		if (err?.code === "23514") return fail(400, { codeError: err.message })
		if (err) return fail(500, { codeError: errorRef("Could not create the code", err) })

		return { code: data[0].code, codeExpires: data[0].expires_at }
	},

	revokeCode: async ({ request, params, locals: { user, supabaseServer } }) => {
		if (!user) return fail(401, { codeError: "You need to login." })
		const id = String((await request.formData()).get("id") ?? "")
		if (!UUID.test(id)) return fail(404, { codeError: "Code not found." })
		const scriptId = await scriptIdAt(supabaseServer, params.url)
		if (!scriptId) return fail(404, { codeError: "Script not found." })

		const { data, error: err } = await supabaseServer
			.schema("scripts")
			.from("share_codes")
			.delete()
			.eq("id", id)
			.eq("script_id", scriptId)
			.is("redeemed_at", null)
			.select("id")
		if (err) return fail(500, { codeError: errorRef("Could not revoke the code", err) })
		if (!data.length) return fail(404, { codeError: "Code not found." })

		return { codeMessage: "Code revoked." }
	},

	revokeGrant
}
