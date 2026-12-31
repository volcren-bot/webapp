import { Constants, type Database } from "#lib/types/supabase"

type Enums = Database["feedback"]["Enums"]
export type ReportStatus = Enums["report_status"]
export type ReportKind = Enums["report_kind"]
export type ReportTarget = Enums["report_target"]
export type ListedReport = Omit<
	Database["feedback"]["Functions"]["list_reports"]["Returns"][number],
	"unread_message"
> & { unread_message: number | null }

/** `feedback.report_status`, in workflow order. */
export const REPORT_STATUSES = Constants.feedback.Enums.report_status
export const REPORT_KINDS = Constants.feedback.Enums.report_kind
export const REPORT_TARGETS = Constants.feedback.Enums.report_target

export const STATUS_LABELS: Record<ReportStatus, string> = {
	open: "open",
	in_progress: "in progress",
	resolved: "resolved",
	rejected: "rejected"
}

export const STATUS_COLORS: Record<ReportStatus, string> = {
	open: "var(--tn-yellow)",
	in_progress: "var(--tn-blue)",
	resolved: "var(--tn-green)",
	rejected: "var(--tn-comment)"
}

export const KIND_LABELS: Record<ReportKind, string> = {
	bug: "bug report",
	feature: "feature request"
}

export const KIND_PATHS: Record<ReportKind, string> = {
	bug: "/reports/bugs",
	feature: "/reports/features"
}

export const KIND_COLORS: Record<ReportKind, string> = {
	bug: "var(--tn-red)",
	feature: "var(--tn-purple)"
}

export const TARGET_LABELS: Record<ReportTarget, string> = {
	script: "script",
	sdk: "SDK",
	client: "client",
	website: "website"
}

export const INVOLVEMENTS = ["me", "others", "all"] as const
export type Involvement = (typeof INVOLVEMENTS)[number]

export const INVOLVEMENT_LABELS: Record<Involvement, string> = {
	me: "involving me",
	others: "not involving me",
	all: "everything"
}

const isOneOf =
	<T extends string>(values: readonly T[]) =>
	(value: unknown): value is T =>
		typeof value === "string" && (values as readonly string[]).includes(value)

export const isReportStatus = isOneOf(REPORT_STATUSES)
export const isReportKind = isOneOf(REPORT_KINDS)
export const isReportTarget = isOneOf(REPORT_TARGETS)
const isInvolvement = isOneOf(INVOLVEMENTS)

export function involvementFrom(params: URLSearchParams): Involvement {
	const value = params.get("involves")
	return isInvolvement(value) ? value : "me"
}

/** What a report is about: its script's title for a script report, the target otherwise. */
export const reportSubject = (report: { target: ReportTarget; script_title: string | null }) =>
	report.target === "script" ? (report.script_title ?? "a script") : TARGET_LABELS[report.target]

export const conversationPath = (id: string) => `/reports/${id}/conversation`

export const reportPath = (report: { id: string; unread_message: number | null }) =>
	report.unread_message ? conversationPath(report.id) : `/reports/${report.id}`

const fence = (text: string) => {
	const ticks = "`".repeat(Math.max(2, ...Array.from(text.matchAll(/`+/g), (run) => run[0].length)) + 1)
	return `${ticks}\n${text}\n${ticks}`
}

export function agentPrompt(
	report: {
		target: ReportTarget
		script_title: string | null
		description: string | null
		diagnostics: unknown
		settings: unknown
		snapshot: unknown
	},
	logLines: string[],
	agentLogLines: string[]
) {
	const about = report.script_title
		? `on the ${report.script_title} script`
		: `in the ${TARGET_LABELS[report.target]}`
	const parts = [
		`A user reported a bug ${about} with the following description:\n${fence(report.description || "No description.")}`
	]
	const attachments: [string, unknown][] = [
		["These are the diagnostics", report.diagnostics],
		["These are the settings", report.settings],
		["This is the game state", report.snapshot]
	]
	for (const [intro, value] of attachments) {
		if (value != null) parts.push(`${intro}:\n${fence(JSON.stringify(value))}`)
	}
	const logs: [string, string[]][] = [
		["lines logged", logLines],
		["lines of the agent's log (the agent is the DLL injected into the game client)", agentLogLines]
	]
	for (const [what, lines] of logs) {
		if (lines.length) parts.push(`These are the last ${lines.length} ${what}:\n${fence(lines.join("\n"))}`)
	}
	parts.push(
		"Without changing anything, explain to me what you think happened and tell me how it could be fixed. If you need more log lines to understand the issue ask me for them."
	)
	return parts.join("\n\n")
}
