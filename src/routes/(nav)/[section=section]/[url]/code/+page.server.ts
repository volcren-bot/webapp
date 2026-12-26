import { createHash } from "node:crypto"
import { error } from "@sveltejs/kit"
import { manifestText } from "#lib/revisions"
import { diffView, fileView, type CodeView } from "#lib/server/code.server"
import { FilesGone, readRevisionFiles } from "#lib/server/files.server"
import { refError } from "#lib/server/supabase.server"

const MAX_LISTED_REVISIONS = 100
const MAX_REVISION = 999_999_999
const MANIFEST_ENTRY = "manifest.json (settings)"
const EMPTY = new Uint8Array()

const COLUMNS = "revision, status, files, entry, manifest, created_at"

const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex")

export const load = async ({ parent, url, setHeaders, locals: { supabaseServer } }) => {
	const { script, canReadCode } = await parent()
	if (!canReadCode) error(404, "Script not found")
	setHeaders({ "cache-control": "private, no-store" })

	const versions = () => supabaseServer.schema("scripts").from("versions")
	const list = await versions()
		.select("revision, status")
		.eq("id", script.id)
		.order("revision", { ascending: false })
		.limit(MAX_LISTED_REVISIONS)
	if (list.error) refError(500, "Could not list the revisions", list.error)

	const asked = url.searchParams.get("revision")
	const revision = asked === null ? script.revision || list.data[0]?.revision : Number(asked)
	if (revision === undefined) return { revisions: list.data, shown: null }
	if (!Number.isInteger(revision) || revision < 1 || revision > MAX_REVISION) error(404, "Revision not found")

	const [selected, earlier] = await Promise.all([
		versions().select(COLUMNS).eq("id", script.id).eq("revision", revision).maybeSingle(),
		versions()
			.select(COLUMNS)
			.eq("id", script.id)
			.eq("status", "live")
			.lt("revision", revision)
			.order("revision", { ascending: false })
			.limit(1)
			.maybeSingle()
	])
	if (selected.error) refError(500, "Could not read the revision", selected.error)
	if (earlier.error) refError(500, "Could not read the previous revision", earlier.error)
	const version = selected.data
	if (!version) error(404, "Revision not found")
	const previous = earlier.data

	type Version = typeof version
	const namesOf = (v: Version) => [
		...new Set([v.entry, ...v.files].filter((name) => v.files.includes(name))),
		...(v.manifest == null ? [] : [MANIFEST_ENTRY])
	]
	const read = async <T>(v: Version, names: string[], use: (bytes: Uint8Array) => T) => {
		const found = await readRevisionFiles(
			supabaseServer,
			script.id,
			v.revision,
			names.filter((name) => v.files.includes(name)),
			use
		)
		if (v.manifest != null && names.includes(MANIFEST_ENTRY))
			found.set(MANIFEST_ENTRY, use(new TextEncoder().encode(manifestText(v.manifest))))
		return found
	}

	const compared = url.searchParams.has("changes") ? previous : null
	const names = [...new Set([...namesOf(version), ...(compared ? namesOf(compared) : [])])]
	let files: { name: string; change: "added" | "removed" | "changed" | null }[]
	let name: string | undefined
	let view: CodeView | null = null
	try {
		if (compared) {
			const [before, after] = await Promise.all([read(compared, names, digest), read(version, names, digest)])
			files = names.flatMap((name) => {
				if (before.get(name) === after.get(name)) return []
				return [{ name, change: !before.has(name) ? "added" : !after.has(name) ? "removed" : "changed" }]
			})
		} else {
			files = names.map((name) => ({ name, change: null }))
		}

		const wanted = url.searchParams.get("file")
		name = (files.find((file) => file.name === wanted) ?? files[0])?.name
		if (name !== undefined) {
			const same = (bytes: Uint8Array) => bytes
			const [before, after] = await Promise.all([
				compared ? read(compared, [name], same) : null,
				read(version, [name], same)
			])
			const current = after.get(name) ?? EMPTY
			view = before ? diffView(before.get(name) ?? EMPTY, current) : fileView(current)
		}
	} catch (e) {
		if (e instanceof FilesGone) error(410, "This revision's files are no longer stored.")
		refError(500, `Could not read revision ${revision}'s files`, e)
	}

	return {
		revisions: list.data,
		shown: {
			revision,
			status: version.status,
			createdAt: version.created_at,
			previous: previous?.revision ?? null,
			comparing: compared !== null,
			files,
			file: name ?? null,
			view
		}
	}
}
