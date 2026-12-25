import { fail, redirect } from "@sveltejs/kit"
import { message, superValidate } from "sveltekit-superforms"
import { zod4 } from "sveltekit-superforms/adapters"
import { scriptSchema } from "#lib/schemas"
import { roleAtLeast } from "#lib/scripts"
import { scriptPath, sectionOf } from "#lib/sections"
import { refreshScript } from "#lib/server/scripts.server"
import { announceScript } from "#lib/server/discord.server"
import { errorRef, supabaseAdmin } from "#lib/server/supabase.server"
import { authorShare } from "#lib/server/payments.server"
import { scriptIdAt } from "../../script.server"

export const load = async ({ parent }) => {
	const { script } = await parent()
	const [form, share] = await Promise.all([
		superValidate(
			{
				title: script.title,
				description: script.description,
				content: script.content,
				type: script.type,
				price: script.price,
				stage: script.stage,
				categories: script.categories
			},
			zod4(scriptSchema),
			{ errors: false }
		),
		authorShare()
	])
	return { form, authorShare: share }
}

export const actions = {
	update: async ({ request, params, url, locals: { user, supabaseServer } }) => {
		const form = await superValidate(request, zod4(scriptSchema))
		if (!user) return message(form, "You need to login to edit a script.", { status: 401 })
		if (!form.valid) return fail(400, { form })

		const id = await scriptIdAt(supabaseServer, params.url)
		if (!id) return message(form, "Script not found.", { status: 404 })
		const scripts = supabaseServer.schema("scripts")

		const { title, description, content, type, price, stage, categories } = form.data

		const base = await scripts
			.from("scripts")
			.update({ title, description, content })
			.eq("id", id)
			.select("id")
		if (base.error) return message(form, errorRef("Could not save the script", base.error), { status: 500 })
		if (!base.data.length) return message(form, "You can't edit this script.", { status: 403 })

		const meta = await scripts.from("metadata").update({ type, price, stage, categories }).eq("id", id)
		if (meta.error) return message(form, errorRef("Could not save the script", meta.error), { status: 400 })

		await refreshScript(id)
		await announceScript(id, url.origin)

		const { data: saved } = await scripts.from("scripts").select("url").eq("id", id).single()
		if (saved && (saved.url !== params.url || sectionOf(categories) !== params.section))
			redirect(303, `${scriptPath(saved.url, categories)}/settings`)

		return message(form, "Saved.")
	},

	publish: async ({ request, params, url, locals: { user, supabaseServer } }) => {
		if (!user) return fail(401, { message: "You need to login." })
		const published = (await request.formData()).get("published") === "true"

		const { data, error: err } = await supabaseServer
			.schema("scripts")
			.from("scripts")
			.update({ published })
			.eq("url", params.url)
			.select("id")
		if (err) return fail(500, { message: errorRef("Could not change the visibility", err) })
		if (!data.length) return fail(403, { message: "You can't edit this script." })
		await refreshScript(data[0].id)
		if (published) await announceScript(data[0].id, url.origin)

		return { message: published ? "Script is public." : "Script is hidden." }
	},

	delete: async ({ request, params, locals: { user, getProfile, supabaseServer } }) => {
		if (!user) return fail(401, { message: "You need to login." })
		if (!roleAtLeast((await getProfile())?.role, "moderator"))
			return fail(403, { message: "Only moderators and administrators can delete scripts." })
		if ((await request.formData()).get("confirm") !== params.url)
			return fail(400, { message: "Type the script's url to confirm the delete." })

		const scriptId = await scriptIdAt(supabaseServer, params.url)
		if (!scriptId) return fail(404, { message: "Script not found." })

		try {
			await deleteScript(scriptId)
		} catch (e) {
			return fail(500, { message: errorRef("Could not delete the script", e) })
		}
		await refreshScript(scriptId)
		redirect(303, `/${params.section}`)
	}
}

async function listObjects(
	storage: ReturnType<ReturnType<typeof supabaseAdmin>["storage"]["from"]>,
	prefix: string
) {
	const paths: string[] = []
	const pending = [prefix]
	while (pending.length) {
		const dir = pending.pop()!
		for (let offset = 0; ; offset += 1000) {
			const { data, error: err } = await storage.list(dir, { limit: 1000, offset })
			if (err) throw err
			for (const entry of data) (entry.id ? paths : pending).push(`${dir}/${entry.name}`)
			if (data.length < 1000) break
		}
	}
	return paths
}

async function deleteScript(id: string) {
	const admin = supabaseAdmin()

	const bucket = admin.storage.from("scripts")
	const objects = await listObjects(bucket, id)
	for (let i = 0; i < objects.length; i += 100) {
		const { error: err } = await bucket.remove(objects.slice(i, i + 100))
		if (err) throw err
	}

	const stats = admin.schema("stats")
	const results = await Promise.all([
		stats.from("stats").delete().eq("id", id),
		stats.from("values").delete().eq("id", id),
		stats.from("values_custom").delete().eq("id", id),
		stats.from("limits").delete().eq("id", id),
		stats.from("limits_custom").delete().eq("id", id),
		stats.from("website").delete().eq("id", id),
		stats.from("website_monthly").delete().eq("id", id)
	])
	for (const { error: err } of results) if (err) throw err

	const scripts = admin.schema("scripts")
	const { data: bundles, error: bundleErr } = await scripts
		.from("bundles")
		.select("id, scripts")
		.contains("scripts", [id])
	if (bundleErr) throw bundleErr
	for (const bundle of bundles) {
		const { error: err } = await scripts
			.from("bundles")
			.update({ scripts: bundle.scripts.filter((s) => s !== id) })
			.eq("id", bundle.id)
		if (err) throw err
	}

	for (const table of ["versions", "metadata", "protected"] as const) {
		const { error: err } = await scripts.from(table).delete().eq("id", id)
		if (err) throw err
	}
	const { error: err } = await scripts.from("scripts").delete().eq("id", id)
	if (err) throw err
}
