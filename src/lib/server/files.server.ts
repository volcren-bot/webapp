import { revisionFolder } from "#lib/revisions"
import { decryptFile, revisionKey } from "#lib/server/encryption.server"

const READ_CONCURRENCY = 8

export class FilesGone extends Error {}

export async function readRevisionFiles<T>(
	supabase: App.Locals["supabaseServer"],
	scriptId: string,
	revision: number,
	names: string[],
	use: (bytes: Uint8Array) => T | Promise<T>
): Promise<Map<string, T>> {
	const storage = supabase.storage.from("scripts")
	const folder = revisionFolder(scriptId, revision)
	const key = await revisionKey(scriptId, revision)
	const results = new Map<string, T>()
	const waiting = [...names]

	const work = async () => {
		for (let name = waiting.shift(); name !== undefined; name = waiting.shift()) {
			const path = `${folder}/${name}`
			const { data, error } = await storage.download(path)
			if (!data) {
				if ((await storage.exists(path)).data === false) throw new FilesGone()
				throw error
			}
			const sealed = new Uint8Array(await data.arrayBuffer())
			results.set(name, await use(key ? await decryptFile(sealed, key, scriptId, revision, name) : sealed))
		}
	}
	await Promise.all(Array.from({ length: Math.min(READ_CONCURRENCY, names.length) }, work))
	return results
}
