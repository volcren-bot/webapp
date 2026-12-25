export const load = async ({ parent, locals: { supabaseServer } }) => {
	const { script } = await parent()
	const feedback = supabaseServer.schema("feedback")
	const [summary, reports] = await Promise.all([
		feedback.rpc("score_summary", { p_script: script.id }).maybeSingle(),
		feedback.rpc("list_reports", { p_script: script.id, p_targets: ["script"] })
	])
	const open = (reports.data ?? []).filter((r) => r.status === "open" || r.status === "in_progress")
	return {
		count: summary.data?.count ?? 0,
		average: summary.data?.average ?? null,
		histogram: summary.data?.histogram ?? [],
		bugs: open.filter((r) => r.kind === "bug").length,
		features: open.filter((r) => r.kind === "feature").length,
		total: reports.data?.length ?? 0
	}
}
