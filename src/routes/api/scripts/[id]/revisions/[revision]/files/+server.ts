import { error } from "@sveltejs/kit"
import { MANIFEST_FILE, manifestText } from "#lib/revisions"
import { FilesGone, readRevisionFiles } from "#lib/server/files.server"
import { errorRef } from "#lib/server/supabase.server"
import { zip, type ZipEntry } from "#lib/server/zip.server"
import { UUID } from "#lib/utils"

const MAX_REVISION = 999_999_999

export const GET = async ({ params, locals: { supabaseServer, user } }) => {
	if (!user) error(401, "Log in to download revisions.")
	const revision = Number(params.revision)
	if (!UUID.test(params.id) || !Number.isInteger(revision) || revision < 1 || revision > MAX_REVISION) {
		error(404, "Revision not found")
	}

	const { data: version, error: versionErr } = await supabaseServer
		.schema("scripts")
		.from("versions")
		.select("files, manifest")
		.eq("id", params.id)
		.eq("revision", revision)
		.maybeSingle()
	if (versionErr) error(500, errorRef("Could not read the revision", versionErr))
	if (!version) error(404, "Revision not found")

	let entries: ZipEntry[]
	try {
		const read = await readRevisionFiles(supabaseServer, params.id, revision, version.files, (bytes) => bytes)
		entries = Array.from(read, ([name, bytes]) => ({ name, bytes }))
	} catch (e) {
		if (e instanceof FilesGone) error(410, "This revision's files are no longer stored.")
		error(500, errorRef(`Could not read revision ${revision}'s files`, e))
	}
	if (version.manifest != null) {
		entries.push({ name: MANIFEST_FILE, bytes: new TextEncoder().encode(manifestText(version.manifest)) })
	}

	return new Response(zip(entries), {
		headers: {
			"content-type": "application/zip",
			"content-disposition": `attachment; filename="${params.id}-r${revision}.zip"`,
			"cache-control": "private, no-store"
		}
	})
}
