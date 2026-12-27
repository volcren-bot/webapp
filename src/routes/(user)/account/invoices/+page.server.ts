import { redirect } from "@sveltejs/kit"
import { refError } from "#lib/server/supabase.server"
import { UUID } from "#lib/utils"

const PAGE_SIZE = 25
const MAX_PAGE = 1000
const DAY = /^\d{4}-\d{2}-\d{2}$/
const INVOICE_ID = /^[\w-]{1,64}$/

const STATUSES = {
	paid: ["paid"],
	unpaid: ["pending"],
	expired: ["expired", "invalid"]
} as const

const isStatus = (value: string): value is keyof typeof STATUSES => Object.hasOwn(STATUSES, value)

const dayStart = (value: string, offset = 0) => {
	if (!DAY.test(value)) return null
	const date = new Date(`${value}T00:00:00Z`)
	if (Number.isNaN(date.getTime()) || !date.toISOString().startsWith(value)) return null
	date.setUTCDate(date.getUTCDate() + offset)
	return date.toISOString()
}

export const load = async ({ url, locals: { supabaseServer, user } }) => {
	if (!user) redirect(303, "/auth")

	const param = (name: string) => (url.searchParams.get(name) ?? "").trim().slice(0, 64)
	const status = param("status")
	const from = dayStart(param("from"))
	const until = dayStart(param("to"), 1)
	const search = param("search")
	const page = Math.min(Math.max(Math.trunc(Number(param("page"))) || 1, 1), MAX_PAGE)

	const filters = {
		status: isStatus(status) ? status : "",
		from: from ? param("from") : "",
		to: until ? param("to") : "",
		search
	}
	if (search && !INVOICE_ID.test(search)) return { filters, invoices: [], total: 0, page: 1, pages: 1 }

	let query = supabaseServer
		.schema("payments")
		.from("payments")
		.select("id, status, microcredits, bonus, amount, created_at", { count: "exact" })
		.eq("user_id", user.id)
	if (isStatus(status)) query = query.in("status", [...STATUSES[status]])
	if (from) query = query.gte("created_at", from)
	if (until) query = query.lt("created_at", until)
	if (search) query = query.eq(UUID.test(search) ? "id" : "provider_id", search)

	const start = (page - 1) * PAGE_SIZE
	const { data, count, error } = await query
		.order("created_at", { ascending: false })
		.order("id")
		.range(start, start + PAGE_SIZE - 1)
	if (error?.code === "PGRST103") {
		const first = new URLSearchParams(filters)
		redirect(303, `/account/invoices?${first}`)
	}
	if (error) refError(500, "Could not load your invoices", error)

	const total = count ?? 0
	return { filters, invoices: data ?? [], total, page, pages: Math.max(Math.ceil(total / PAGE_SIZE), 1) }
}
