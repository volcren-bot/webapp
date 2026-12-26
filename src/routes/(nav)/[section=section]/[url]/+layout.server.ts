import { error, redirect } from "@sveltejs/kit"
import { roleAtLeast } from "#lib/scripts"
import { sectionOf } from "#lib/sections"
import { getPublicScript } from "#lib/server/scripts.server"
import type { Database } from "#lib/types/supabase"

type ScriptTables = Database["scripts"]["Tables"]

type ScriptPage = Pick<
	ScriptTables["scripts"]["Row"],
	| "id"
	| "url"
	| "title"
	| "description"
	| "content"
	| "published"
	| "is_community"
	| "is_granted"
	| "author_banned"
> & {
	metadata: Pick<ScriptTables["metadata"]["Row"], "type" | "categories" | "stage" | "price"> | null
	protected: Pick<
		ScriptTables["protected"]["Row"],
		"author" | "revision" | "created_at" | "updated_at" | "queueable" | "broken" | "changelog"
	> | null
}

export const load = async ({ params, url, locals: { supabaseServer, user, getProfile } }) => {
	const scripts = supabaseServer.schema("scripts")
	const profile = await getProfile()

	const hit = await getPublicScript(params.url)
	const cached =
		hit && hit.protected.author !== user?.id && !roleAtLeast(profile?.role, "moderator") ? hit : null

	const { data: script } = cached
		? { data: { ...cached, is_community: false, is_granted: false, author_banned: false } }
		: await scripts
				.from("scripts")
				.select(
					`id, url, title, description, content, published, is_community, is_granted, author_banned,
			metadata(type, categories, stage, price),
			protected(author, revision, created_at, updated_at, queueable, broken, changelog)`
				)
				.eq("url", params.url)
				.maybeSingle()
				.overrideTypes<ScriptPage, { merge: false }>()

	if (!script) {
		const { data: old } = await scripts
			.from("slugs")
			.select("scripts(url)")
			.eq("slug", params.url)
			.maybeSingle()
		const current = old?.scripts?.url
		if (current && current !== params.url) redirect(301, `/${params.section}/${current}`)
	}

	const metadata = script?.metadata
	const info = script?.protected
	if (!script || !metadata || !info) error(404, "Script not found")

	const section = sectionOf(metadata.categories)
	if (section !== params.section)
		redirect(303, `/${section}${url.pathname.slice(params.section.length + 1)}${url.search}`)

	const own = user != null && info.author === user.id
	const staff = roleAtLeast(profile?.role, "moderator")

	const [author, grant] = await Promise.all([
		cached ? null : scripts.rpc("get_authors", { script_ids: [script.id] }).maybeSingle(),
		cached && user
			? scripts
					.from("grants")
					.select("user_id")
					.eq("script_id", script.id)
					.eq("user_id", user.id)
					.maybeSingle()
			: null
	])

	return {
		script: {
			id: script.id,
			title: script.title,
			description: script.description,
			content: script.content,
			published: script.published,
			...metadata,
			revision: info.revision,
			changelog: info.changelog,
			queueable: info.queueable,
			broken: info.broken,
			createdAt: info.created_at,
			updatedAt: info.updated_at,
			author: cached?.author ?? author?.data?.username ?? "unknown",
			authorId: info.author,
			community: script.is_community === true,
			granted: cached ? grant?.data != null : script.is_granted === true,
			authorBanned: script.author_banned === true
		},
		own,
		canReadCode:
			own ||
			(roleAtLeast(profile?.role, "tester") &&
				!(profile?.role === "scripter" && metadata.type === "premium")),
		canEdit: own || staff,
		canDelete: staff
	}
}
