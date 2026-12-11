import { error, fail, redirect } from "@sveltejs/kit"
import { isReportKind, isReportStatus, isReportTarget, KIND_PATHS } from "#lib/feedback"
import { parseLog } from "#lib/log"
import { roleAtLeast } from "#lib/scripts"
import { errorRef } from "#lib/server/supabase.server"
import type { Database } from "#lib/types/supabase"
import { UUID } from "#lib/utils"

export const load = async ({ params, locals: { user, supabaseServer, getProfile } }) => {
	if (!user) redirect(303, "/auth")
	if (!UUID.test(params.id)) error(404, "Report not found")

	const feedback = supabaseServer.schema("feedback")
	const [listed, attachments, profile] = await Promise.all([
		feedback.rpc("list_reports", { p_id: params.id }).maybeSingle(),
		feedback
			.from("reports")
			.select("log, agent_log, snapshot, diagnostics, settings")
			.eq("id", params.id)
			.maybeSingle(),
		getProfile()
	])
	if (listed.error) error(500, errorRef("Could not load the report", listed.error))
	if (attachments.error) error(500, errorRef("Could not load the report", attachments.error))
	const report = listed.data
	if (!report || !attachments.data) error(404, "Report not found")

	const scriptReport = report.target === "script"
	const [author, testers] = await Promise.all([
		report.script_id
			? supabaseServer.schema("scripts").rpc("is_author", { user_id: user.id, script_id: report.script_id })
			: { data: false },
		feedback.rpc("list_testers")
	])
	const moderator = roleAtLeast(profile?.role, "moderator")
	const canAssign = moderator || (scriptReport && author.data === true)

	const { log, agent_log, diagnostics, ...rest } = attachments.data
	const sent = diagnostics ?? {}
	const withRevision =
		report.revision != null && typeof sent === "object" && !Array.isArray(sent)
			? { revision: report.revision, ...sent }
			: diagnostics
	return {
		report: { ...report, ...rest, diagnostics: withRevision },
		log: log ? parseLog(log) : null,
		agentLog: agent_log ? parseLog(agent_log) : null,
		canAssign,
		canManage: canAssign || report.assigned_to === user.id,
		canMove: roleAtLeast(profile?.role, "tester"),
		canDelete: report.user_id === user.id || moderator,
		testers: canAssign ? (testers.data ?? []) : []
	}
}

const update = (
	supabaseServer: App.Locals["supabaseServer"],
	id: string,
	values: Database["feedback"]["Tables"]["reports"]["Update"]
) => supabaseServer.schema("feedback").from("reports").update(values).eq("id", id).select("id")

export const actions = {
	status: async ({ request, params, locals: { user, supabaseServer } }) => {
		if (!user) return fail(401, { message: "You need to login." })
		const status = (await request.formData()).get("status")
		if (!isReportStatus(status)) return fail(400, { message: "Pick a status." })

		const { data, error: err } = await update(supabaseServer, params.id, { status })
		if (err?.code === "42501") return fail(403, { message: "You can't change this report's status." })
		if (err) return fail(500, { message: errorRef("Could not change the status", err) })
		if (!data.length) return fail(403, { message: "You can't change this report." })
		return { message: "Status saved." }
	},

	assign: async ({ request, params, locals: { user, supabaseServer } }) => {
		if (!user) return fail(401, { message: "You need to login." })
		const who = String((await request.formData()).get("user") ?? "")
		if (who && !UUID.test(who)) return fail(400, { message: "Pick a tester." })

		const { data, error: err } = await update(supabaseServer, params.id, { assigned_to: who || null })
		if (err?.code === "42501")
			return fail(403, { message: "Only the script's author or a moderator can assign this report." })
		if (err?.code === "23514") return fail(400, { message: err.message })
		if (err) return fail(500, { message: errorRef("Could not assign the report", err) })
		if (!data.length) return fail(403, { message: "You can't change this report." })
		return { message: who ? "Report assigned." : "Assignment removed." }
	},

	move: async ({ request, params, locals: { user, supabaseServer } }) => {
		if (!user) return fail(401, { message: "You need to login." })
		const form = await request.formData()
		const kind = form.get("kind")
		const target = form.get("target")
		if (!isReportKind(kind) || !isReportTarget(target))
			return fail(400, { message: "Pick a kind and a target." })

		const { data, error: err } = await update(supabaseServer, params.id, { kind, target })
		if (err?.code === "42501") return fail(403, { message: "Only testers can move a report." })
		if (err?.code === "23514")
			return fail(400, { message: "Only a report sent from a script's run can be about it." })
		if (err) return fail(500, { message: errorRef("Could not move the report", err) })
		if (!data.length) return fail(403, { message: "You can't change this report." })
		return { message: "Report moved." }
	},

	delete: async ({ params, locals: { user, supabaseServer } }) => {
		if (!user) return fail(401, { message: "You need to login." })
		const { data, error: err } = await supabaseServer
			.schema("feedback")
			.from("reports")
			.delete()
			.eq("id", params.id)
			.select("kind")
		if (err) return fail(500, { message: errorRef("Could not delete the report", err) })
		if (!data.length) return fail(403, { message: "You can't delete this report." })
		redirect(303, KIND_PATHS[data[0].kind])
	}
}
