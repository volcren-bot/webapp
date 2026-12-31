import { involvementFrom, reportPath } from "#lib/feedback"
import { INVOLVED } from "#lib/server/reports"
import { errorRef } from "#lib/server/supabase.server"
import { UUID } from "#lib/utils"
import { error, fail, redirect } from "@sveltejs/kit"

const MAX_REPORTS = 200

export const load = async ({ url, locals: { user, supabaseServer } }) => {
	if (!user) redirect(303, "/auth")

	const involves = involvementFrom(url.searchParams)
	const feedback = supabaseServer.schema("feedback")
	const [listed, marks] = await Promise.all([
		feedback.rpc("list_reports", { p_unread: true, p_involved: INVOLVED[involves] }),
		feedback.from("report_unread").select("report_id", { count: "exact", head: true })
	])
	if (listed.error) error(500, errorRef("Could not list the unread reports", listed.error))
	if (marks.error) errorRef("Could not count the unread reports", marks.error)

	const reports = listed.data
	const total = marks.count ?? reports.length
	if (total === 1 && reports.length === 1 && !url.searchParams.has("involves"))
		redirect(303, reportPath(reports[0]))
	return { reports, involves, hidden: Math.max(0, total - reports.length) }
}

export const actions = {
	read: async ({ request, locals: { user, supabaseServer } }) => {
		if (!user) return fail(401, { message: "You need to login." })
		const form = await request.formData()
		const reports = form.getAll("report").map(String)
		const upTo = Number(form.get("up_to"))
		if (
			!reports.length ||
			reports.length > MAX_REPORTS ||
			!reports.every((id) => UUID.test(id)) ||
			!Number.isSafeInteger(upTo) ||
			upTo < 0
		)
			return fail(400, { message: "Reload the page and try again." })

		const { error: err } = await supabaseServer
			.schema("feedback")
			.rpc("read_reports", { p_reports: reports, p_up_to: upTo })
		if (err) return fail(500, { message: errorRef("Could not mark the reports read", err) })
		return { ok: true }
	}
}
