import { fail, redirect } from "@sveltejs/kit"
import {
	involvementFrom,
	isReportStatus,
	isReportTarget,
	type Involvement,
	type ReportKind,
	type ReportStatus,
	type ReportTarget
} from "#lib/feedback"
import { errorRef } from "#lib/server/supabase.server"
import { UUID } from "#lib/utils"

const MAX_DESCRIPTION = 2000
const MAX_SEARCH = 100
export const INVOLVED: Record<Involvement, boolean | undefined> = { me: true, others: false, all: undefined }
const DEFAULT_STATUSES: ReportStatus[] = ["open", "in_progress"]

/** Row level security decides what the viewer sees: their own reports, those on their scripts, those assigned to them, or everything for tester+. */
export async function listReports(url: URL, { user, supabaseServer }: App.Locals, kind: ReportKind) {
	if (!user) redirect(303, "/auth")

	const params = url.searchParams
	const scriptParam = params.get("script")
	const script = scriptParam && UUID.test(scriptParam) ? scriptParam : null
	const targets = [...new Set(params.getAll("target").filter(isReportTarget))]
	const chosenStatuses = [...new Set(params.getAll("status").filter(isReportStatus))]
	const statuses = chosenStatuses.length ? chosenStatuses : DEFAULT_STATUSES
	const involves = involvementFrom(params)
	const q = (params.get("q") ?? "").trim().slice(0, MAX_SEARCH)

	const { data, error: err } = await supabaseServer.schema("feedback").rpc("list_reports", {
		p_script: script ?? undefined,
		p_kind: kind,
		p_targets: targets.length ? targets : undefined,
		p_statuses: statuses,
		p_search: q || undefined,
		p_involved: INVOLVED[involves]
	})
	if (err) errorRef("Could not list the reports", err)

	return {
		reports: data ?? [],
		filter: { script, targets, statuses, involves, q },
		scriptTitle: data?.find((r) => r.script_id === script)?.script_title ?? null
	}
}

const REFUSALS: Record<string, string> = {
	"23514": "Describe the problem or the feature.",
	"54000": "You've sent 5 reports in the last hour. Try again later.",
	"42501": "This account can't send reports.",
	P0002: "That script wasn't found."
}

export async function submitReport(
	{ user, supabaseServer }: App.Locals,
	form: FormData,
	kind: ReportKind,
	target: ReportTarget
) {
	if (!user) return fail(401, { message: "You need to login." })
	const script = String(form.get("script") ?? "")
	const description = String(form.get("description") ?? "").trim()

	if (target === "script" && !UUID.test(script)) return fail(400, { message: "Pick a script." })
	if (!description) return fail(400, { message: REFUSALS["23514"] })
	if (description.length > MAX_DESCRIPTION)
		return fail(400, { message: `Keep it under ${MAX_DESCRIPTION} characters.` })

	const { data, error: err } = await supabaseServer.schema("feedback").rpc("submit_report", {
		p_kind: kind,
		p_target: target,
		p_description: description,
		p_script: target === "script" ? script : undefined
	})
	if (err?.code && REFUSALS[err.code]) return fail(400, { message: REFUSALS[err.code] })
	if (err) return fail(500, { message: errorRef("Could not send the report", err) })
	redirect(303, `/reports/${data}`)
}
