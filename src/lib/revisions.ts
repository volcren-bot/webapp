import type { SupabaseClient } from "@supabase/supabase-js"
import { API_URL } from "$app/env/public"
import { ENCRYPTION_OVERHEAD, encryptFile, encryptedSize, keyHex, newRevisionKey } from "#lib/encryption"
import { megabytes } from "#lib/scripts"
import type { Database, Json } from "#lib/types/supabase"

/** The scripts bucket allows 5 MB per object, and the encrypted file is a little larger than the plain one. */
export const MAX_FILE_BYTES = 5 * 1024 * 1024 - ENCRYPTION_OVERHEAD
const UPLOAD_CONCURRENCY = 6

type Client = SupabaseClient<Database>

export interface RevisionProblem {
	file: string
	line: number
	column: number
	message: string
}

export class RevisionCheckFailed extends Error {
	constructor(
		readonly injector: string,
		readonly problems: RevisionProblem[]
	) {
		super(`The revision doesn't pass the checks of release ${injector}.`)
	}
}

export async function checkRevision(id: string, revision: number, bearer: string): Promise<string> {
	const response = await fetch(new URL(`/scripts/${id}/revisions/${revision}/check`, API_URL), {
		method: "POST",
		headers: { authorization: `Bearer ${bearer}` }
	})
	const body = await response.json().catch(() => null)
	if (!response.ok) throw new Error(body?.error ?? `The script check answered ${response.status}.`)
	if (!body.passed) throw new RevisionCheckFailed(body.injector, body.problems)
	return body.injector
}

/** A file path inside a revision: letters, digits, _ . - and / between segments, no "." or ".." segment, at most 200 characters (as in scripts.valid_files). */
const validFileName = (name: string) =>
	name.length <= 200 &&
	name.split("/").every((part) => /^[A-Za-z0-9_.-]+$/.test(part) && part !== "." && part !== "..")

/** Why these files can't make a revision, or null when they can. maxFiles is scripts.config.max_revision_files, null when unknown. */
export function filesProblem(
	files: { name: string; size: number }[],
	locale: string,
	maxFiles: number | null
) {
	if (!files.length) return "A revision needs at least one script file."
	if (maxFiles !== null && files.length > maxFiles) return `At most ${maxFiles} files per revision.`
	const big = files.find((f) => f.size > MAX_FILE_BYTES)
	if (big) return `${big.name} is larger than ${megabytes(MAX_FILE_BYTES, locale)} MB.`
	if (new Set(files.map((f) => f.name)).size !== files.length) return "File names must be unique."
	const bad = files.find((f) => !validFileName(f.name))
	if (bad) return `${bad.name}: file names may only use letters, digits, _ . - and / between folders.`
	return null
}

export const MAX_CHANGELOG_CHARS = 2000

export const readChangelog = (value: unknown) => (typeof value === "string" ? value.trim() : "") || null

export const changelogProblem = (changelog: string | null) =>
	changelog && changelog.length > MAX_CHANGELOG_CHARS
		? `The changelog is longer than ${MAX_CHANGELOG_CHARS} characters.`
		: null

export const MANIFEST_FILE = "manifest.json"

export const manifestText = (manifest: Json) => JSON.stringify(manifest, null, "\t") + "\n"

export const revisionFolder = (scriptId: string, revision: number) =>
	`${scriptId}/${String(revision).padStart(9, "0")}`
const MANIFEST_KEYS = [
	"queueable",
	"goals",
	"settings",
	"finish_grace_minutes",
	"auto_forward",
	"announcements"
]
const MAX_MANIFEST_BYTES = 512 * 1024
const MAX_GOALS = 16
const MAX_FIELDS = 1000
const GOAL_ID = /^[a-z][a-z0-9_]{0,31}$/
const MAX_ANNOUNCED_DROPS = 500
const MAX_ITEM_ID = 2147483647
const SKILLS = [
	"attack",
	"defence",
	"strength",
	"hitpoints",
	"ranged",
	"prayer",
	"magic",
	"cooking",
	"woodcutting",
	"fletching",
	"fishing",
	"firemaking",
	"crafting",
	"smithing",
	"mining",
	"herblore",
	"agility",
	"thieving",
	"slayer",
	"farming",
	"runecraft",
	"hunter",
	"construction",
	"sailing"
]

const isObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value)

function goalsProblem(goals: unknown) {
	if (!Array.isArray(goals)) return "goals must be a list."
	if (goals.length > MAX_GOALS) return `at most ${MAX_GOALS} goals.`
	const ids = new Set<string>()
	for (const goal of goals) {
		if (!isObject(goal) || Object.keys(goal).length !== 2) return "each goal is { id, label }."
		const { id, label } = goal
		if (typeof id !== "string" || !GOAL_ID.test(id))
			return "a goal id is 1 to 32 lowercase letters, digits or _, starting with a letter."
		if (typeof label !== "string" || label.length < 1 || label.length > 64)
			return `goal ${id} needs a label of 1 to 64 characters.`
		if (ids.has(id)) return `goal ${id} is listed twice.`
		ids.add(id)
	}
	return null
}

const hasDuplicates = (list: unknown[]) => new Set(list).size !== list.length

function itemsProblem(key: string, items: unknown) {
	if (items === undefined) return null
	if (!Array.isArray(items)) return `announcements.${key} must be a list.`
	if (items.length > MAX_ANNOUNCED_DROPS)
		return `announcements.${key} has more than ${MAX_ANNOUNCED_DROPS} items.`
	if (!items.every((id) => Number.isInteger(id) && id >= 1 && id <= MAX_ITEM_ID))
		return `announcements.${key} holds item ids, whole numbers from 1.`
	if (hasDuplicates(items)) return `announcements.${key} lists an item twice.`
	return null
}

function announcementsProblem(announcements: unknown) {
	if (!isObject(announcements)) return "announcements must be an object."
	const unknown = Object.keys(announcements).find((key) => !["skills", "drops", "uniques"].includes(key))
	if (unknown) return `unknown key "announcements.${unknown}".`
	const { skills, drops, uniques } = announcements
	if (skills !== undefined) {
		if (!Array.isArray(skills)) return "announcements.skills must be a list."
		const bad = skills.find((skill) => typeof skill !== "string" || !SKILLS.includes(skill.toLowerCase()))
		if (bad !== undefined) return `announcements.skills: "${String(bad)}" isn't a skill name.`
		if (hasDuplicates(skills.map((skill: string) => skill.toLowerCase())))
			return "announcements.skills lists a skill twice."
	}
	const problem = itemsProblem("drops", drops) ?? itemsProblem("uniques", uniques)
	if (problem) return problem
	if (Array.isArray(drops) && Array.isArray(uniques) && drops.some((id) => uniques.includes(id)))
		return "announcements lists an item in both drops and uniques."
	return null
}

function settingsProblem(settings: unknown) {
	if (!isObject(settings) || !Array.isArray(settings.fields))
		return "settings must be an object with a fields list."
	if (settings.fields.length > MAX_FIELDS) return `at most ${MAX_FIELDS} settings fields.`
	if (!settings.fields.every(isObject)) return "each settings field is an object."
	return null
}

export function manifestProblem(manifest: unknown) {
	if (!isObject(manifest)) return `${MANIFEST_FILE} must hold a JSON object.`
	const unknown = Object.keys(manifest).find((key) => !MANIFEST_KEYS.includes(key))
	const grace = manifest.finish_grace_minutes
	const problem = unknown
		? `unknown key "${unknown}".`
		: "queueable" in manifest && typeof manifest.queueable !== "boolean"
			? "queueable must be true or false."
			: "auto_forward" in manifest && typeof manifest.auto_forward !== "boolean"
				? "auto_forward must be true or false."
				: grace !== undefined && !(Number.isInteger(grace) && Number(grace) >= 1 && Number(grace) <= 120)
					? "finish_grace_minutes must be a whole number from 1 to 120."
					: (("goals" in manifest ? goalsProblem(manifest.goals) : null) ??
						("settings" in manifest ? settingsProblem(manifest.settings) : null) ??
						("announcements" in manifest ? announcementsProblem(manifest.announcements) : null))
	return problem && `${MANIFEST_FILE}: ${problem}`
}

export async function readManifest(files: File[]) {
	const file = files.find((f) => f.name === MANIFEST_FILE)
	const modules = files.filter((f) => f !== file)
	if (!file) return { modules, manifest: null, problem: null }
	if (file.size > MAX_MANIFEST_BYTES)
		return { modules, manifest: null, problem: `${MANIFEST_FILE} is larger than 512 KiB.` }
	let manifest: Json
	try {
		manifest = JSON.parse(await file.text())
	} catch {
		return { modules, manifest: null, problem: `${MANIFEST_FILE} isn't valid JSON.` }
	}
	return { modules, manifest, problem: manifestProblem(manifest) }
}

/** Runs `upload` over the files a few at a time; after the first error no new uploads start and it is thrown once those in flight settle. */
async function uploadAll(files: File[], upload: (file: File) => Promise<void>) {
	const queue = [...files]
	const errors: unknown[] = []
	const worker = async () => {
		for (let file = queue.shift(); file && !errors.length; file = queue.shift()) {
			try {
				await upload(file)
			} catch (error) {
				errors.push(error)
			}
		}
	}
	await Promise.all(Array.from({ length: Math.min(UPLOAD_CONCURRENCY, files.length) }, worker))
	if (errors.length) throw errors[0]
}

/** Inserts the pending revision. Clients may only insert these columns (column grants), the sizes tell the database what is coming, and a trigger assigns the revision, so the generated type's required `revision` is cast away. */
export const createRevision = (
	supabase: Client,
	id: string,
	files: File[],
	entry: string,
	manifest: Json | null,
	changelog: string | null
) =>
	supabase
		.schema("scripts")
		.from("versions")
		.insert({
			id,
			files: files.map((f) => f.name),
			sizes: files.map((f) => encryptedSize(f.size)),
			entry,
			manifest,
			changelog
		} as {
			id: string
			files: string[]
			sizes: number[]
			entry: string
			manifest: Json | null
			changelog: string | null
			revision: number
		})
		.select("revision")
		.single()

/** Stores the files encrypted under a fresh key, which the database keeps for the loader, has the API type-check them and makes the revision live. A pending revision blocks the next one, so any failure, a failed check too, discards it before rethrowing. */
export async function storeRevision(
	supabase: Client,
	id: string,
	revision: number,
	files: File[],
	bearer: string,
	publish: () => Promise<void>,
	onUploaded?: (done: number) => void
) {
	const scripts = supabase.schema("scripts")
	try {
		const key = newRevisionKey()
		const keyed = await scripts.rpc("set_version_key", { script_id: id, revision, key: keyHex(key) })
		if (keyed.error) throw keyed.error

		const folder = revisionFolder(id, revision)
		let done = 0
		await uploadAll(files, async (file) => {
			const sealed = await encryptFile(file, key, id, revision, file.name)
			const { error } = await supabase.storage.from("scripts").upload(`${folder}/${file.name}`, sealed)
			if (error) throw error
			onUploaded?.(++done)
		})

		await checkRevision(id, revision, bearer)
		await publish()
	} catch (e) {
		await scripts.rpc("discard_version", { script_id: id, revision })
		throw e
	}
}
