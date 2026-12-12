import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "#lib/types/supabase"
import { usernames } from "#lib/server/admin.server"
import { refError } from "#lib/server/supabase.server"

export type LedgerLine = {
	type: "ledger"
	id: number
	at: string
	kind: string
	amount: number
	balance_after: number
	note: string | null
	fee: number
	bonus: number
	provider: string | null
	topupBonus: number
	grantedBy: string | null
}

export type SessionLine = {
	type: "session"
	id: string
	at: string
	ended_at: string | null
	title: string
	url: string | null
	minutes: number
	amount: number
	fee: number
	bonus: number
}

export type HistoryLine = LedgerLine | SessionLine

const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/

export const historyCursor = (value: string | null) =>
	value && TIMESTAMP.test(value) && Number.isFinite(Date.parse(value)) ? value : null

export async function creditHistory(
	client: SupabaseClient<Database>,
	userId: string,
	{ limit, before = null, granters = false }: { limit: number; before?: string | null; granters?: boolean }
) {
	const payments = client.schema("payments")
	let ledgerQuery = payments
		.from("credits_ledger")
		.select(
			"id, kind, amount, balance_after, note, fee, bonus, granted_by, created_at, payments(provider, bonus)"
		)
		.eq("user_id", userId)
		.is("session_id", null)
		.order("created_at", { ascending: false })
		.limit(limit + 1)
	let sessionQuery = payments
		.from("sessions")
		.select("id, script_id, started_at, ended_at, charged_minutes, charged, bonus_charged, fee_charged")
		.eq("user_id", userId)
		.gt("charged", 0)
		.order("started_at", { ascending: false })
		.limit(limit + 1)
	if (before) {
		ledgerQuery = ledgerQuery.lt("created_at", before)
		sessionQuery = sessionQuery.lt("started_at", before)
	}

	const [ledger, sessions] = await Promise.all([ledgerQuery, sessionQuery])
	if (ledger.error || sessions.error)
		refError(500, "Could not load the balance history", ledger.error ?? sessions.error)

	const scriptIds = [...new Set(sessions.data.map((s) => s.script_id))]
	const [scripts, granter] = await Promise.all([
		scriptIds.length
			? client.schema("scripts").from("scripts").select("id, title, url").in("id", scriptIds)
			: Promise.resolve({ data: [] }),
		granters ? usernames(ledger.data.flatMap((row) => row.granted_by ?? [])) : null
	])
	const named = new Map((scripts.data ?? []).map((s) => [s.id, s]))

	const lines: HistoryLine[] = [
		...ledger.data.map(({ payments: payment, granted_by, created_at, ...entry }): LedgerLine => ({
			...entry,
			type: "ledger",
			at: created_at,
			provider: payment?.provider ?? null,
			topupBonus: payment?.bonus ?? 0,
			grantedBy: granted_by && granter ? granter(granted_by) : null
		})),
		...sessions.data.map((session): SessionLine => ({
			type: "session",
			id: session.id,
			at: session.started_at,
			ended_at: session.ended_at,
			title: named.get(session.script_id)?.title ?? "a script",
			url: named.get(session.script_id)?.url ?? null,
			minutes: session.charged_minutes,
			amount: -session.charged,
			fee: session.fee_charged,
			bonus: -session.bonus_charged
		}))
	].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))

	return { lines: lines.slice(0, limit), more: lines.length > limit }
}
