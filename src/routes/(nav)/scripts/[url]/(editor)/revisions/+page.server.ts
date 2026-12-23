import { fail } from "@sveltejs/kit"
import { newDeployToken } from "#lib/server/deploy.server"
import { maxRevisionFiles, refreshScript } from "#lib/server/scripts.server"
import { communityUsage } from "#lib/server/account.server"
import { announceScript } from "#lib/server/discord.server"
import { errorRef } from "#lib/server/supabase.server"
import { hasAcceptedTerms } from "#lib/server/terms.server"
import { getRelease } from "#lib/server/release.server"
import { checkRevision, RevisionCheckFailed, revisionFolder } from "#lib/revisions"
import { UUID } from "#lib/utils"
import { scriptIdAt } from "../../script.server"

const PER_PAGE = 5
const MAX_PAGE = 100_000

async function filesStored(
	supabase: App.Locals["supabaseServer"],
	scriptId: string,
	revision: number,
	files: string[]
) {
	const storage = supabase.storage.from("scripts")
	const folder = revisionFolder(scriptId, revision)
	const found = await Promise.all(
		files.map((name) =>
			storage.exists(`${folder}/${name}`).then(
				({ data }) => data,
				() => false
			)
		)
	)
	return found.every(Boolean)
}

export const load = async ({ parent, url, locals: { supabaseServer, user } }) => {
	const { script, own } = await parent()
	const scripts = supabaseServer.schema("scripts")
	const page = Math.min(Math.max(Number.parseInt(url.searchParams.get("page") ?? "", 10) || 1, 1), MAX_PAGE)
	const from = (page - 1) * PER_PAGE

	const [versions, usage, termsAccepted, release, tokens, maxFiles] = await Promise.all([
		scripts
			.from("versions")
			.select(
				"revision, status, files, created_at, published_at, checked_injector, injector, auto_forward:manifest->auto_forward, problems, changelog",
				{ count: "exact" }
			)
			.eq("id", script.id)
			.order("revision", { ascending: false })
			.range(from, from + PER_PAGE - 1),
		own && script.community ? communityUsage(supabaseServer) : null,
		user ? hasAcceptedTerms(supabaseServer, user.id) : true,
		getRelease(),
		scripts
			.from("deploy_tokens")
			.select("id, name, created_at, last_used_at")
			.eq("script_id", script.id)
			.order("created_at"),
		maxRevisionFiles()
	])

	return {
		versions: await Promise.all(
			(versions.data ?? []).map(async (version) => ({
				...version,
				downloadable:
					version.status !== "discarded" ||
					(await filesStored(supabaseServer, script.id, version.revision, version.files))
			}))
		),
		latest: release?.version ?? null,
		pages: Math.ceil((versions.count ?? 0) / PER_PAGE),
		page,
		usage,
		termsAccepted,
		tokens: tokens.data ?? [],
		maxFiles
	}
}

export const actions = {
	publishRevision: async ({ request, params, url, locals: { user, supabaseServer } }) => {
		if (!user) return fail(401, { publishError: "You need to login." })
		const revision = Number((await request.formData()).get("revision"))
		if (!Number.isInteger(revision) || revision < 1) return fail(400, { publishError: "Unknown revision." })
		const id = await scriptIdAt(supabaseServer, params.url)
		if (!id) return fail(404, { publishError: "Script not found." })

		const { error: err } = await supabaseServer
			.schema("scripts")
			.rpc("publish_version", { script_id: id, revision })
		if (err?.code === "42501") return fail(403, { publishError: "You can't publish this script." })
		if (err) return fail(400, { publishError: err.message })

		await refreshScript(id)
		await announceScript(id, url.origin, true)
		return { publishedRevision: revision }
	},

	checkLatest: async ({ request, params, locals: { user, supabaseServer } }) => {
		const token = user && (await supabaseServer.auth.getSession()).data.session?.access_token
		if (!token) return fail(401, { checkError: "You need to login." })
		const revision = Number((await request.formData()).get("revision"))
		if (!Number.isInteger(revision) || revision < 1) return fail(400, { checkError: "Unknown revision." })
		const id = await scriptIdAt(supabaseServer, params.url)
		if (!id) return fail(404, { checkError: "Script not found." })

		try {
			const injector = await checkRevision(id, revision, token)
			await refreshScript(id)
			return {
				checkMessage: `Revision ${revision} passes the checks of release ${injector} and now runs on it.`
			}
		} catch (e) {
			if (e instanceof RevisionCheckFailed) {
				return { checkError: `${e.message} It stays on its current release.` }
			}
			return fail(502, {
				checkError: errorRef(e instanceof Error ? e.message : "Could not check the revision.", e)
			})
		}
	},

	createToken: async ({ request, params, locals: { user, supabaseServer } }) => {
		if (!user) return fail(401, { tokenError: "You need to login." })
		const name = String((await request.formData()).get("name") ?? "").trim()
		if (!name || name.length > 64) return fail(400, { tokenError: "Name the token (at most 64 characters)." })

		const scriptId = await scriptIdAt(supabaseServer, params.url)
		if (!scriptId) return fail(404, { tokenError: "Script not found." })

		const { token, hash } = newDeployToken()
		const { error: err } = await supabaseServer
			.schema("scripts")
			.from("deploy_tokens")
			.insert({ script_id: scriptId, name, token_hash: hash })
		if (err?.code === "42501") return fail(403, { tokenError: "You can't manage this script's tokens." })
		if (err) return fail(500, { tokenError: errorRef("Could not create the token", err) })

		return { token, tokenName: name }
	},

	revokeToken: async ({ request, params, locals: { user, supabaseServer } }) => {
		if (!user) return fail(401, { tokenError: "You need to login." })
		const id = String((await request.formData()).get("id") ?? "")
		if (!UUID.test(id)) return fail(404, { tokenError: "Token not found." })
		const scriptId = await scriptIdAt(supabaseServer, params.url)
		if (!scriptId) return fail(404, { tokenError: "Script not found." })

		const { data, error: err } = await supabaseServer
			.schema("scripts")
			.from("deploy_tokens")
			.delete()
			.eq("id", id)
			.eq("script_id", scriptId)
			.select("id")
		if (err) return fail(500, { tokenError: errorRef("Could not revoke the token", err) })
		if (!data.length) return fail(404, { tokenError: "Token not found." })

		return { tokenMessage: "Token revoked." }
	}
}
