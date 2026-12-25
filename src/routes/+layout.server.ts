import { roleAtLeast } from "#lib/scripts"
import { scriptPath } from "#lib/sections"
import { getPublicScripts, type CachedScript } from "#lib/server/scripts.server"
import { supabaseAdmin } from "#lib/server/supabase.server"
import { localeFrom } from "#lib/utils"

const MAX_SIDEBAR_SCRIPTS = 500

type SidebarScript = Pick<CachedScript, "url"> & { metadata: Pick<CachedScript["metadata"], "categories"> }

export const load = async ({
	locals: { safeGetSession, getProfile, supabaseServer },
	setHeaders,
	request,
	depends
}) => {
	depends("app:messages")

	setHeaders({
		"Strict-Transport-Security": "max-age=31536000; includeSubDomains",
		"X-Frame-Options": "SAMEORIGIN",
		"X-Content-Type-Options": "nosniff",
		"Referrer-Policy": "origin-when-cross-origin",
		"Permissions-Policy": "geolocation=(), microphone=(), camera=(), fullscreen=(self), payment=(), midi=()"
	})

	const { session, user } = await safeGetSession()

	// Row-level security decides which scripts this user sees; testers and up read the database, everyone else gets public scripts from the cache plus their own and shared ones.
	const profile = await getProfile()
	const cached = roleAtLeast(profile?.role, "tester") ? null : await getPublicScripts()
	const scriptsTable = () => supabaseServer.schema("scripts").from("scripts")
	const [official, shared, own, unread, unreadReports, unreadReplies] = await Promise.all([
		cached
			? null
			: scriptsTable()
					.select("url, metadata!inner(categories)")
					.eq("is_community", false)
					.order("url")
					.limit(MAX_SIDEBAR_SCRIPTS)
					.overrideTypes<SidebarScript[], { merge: false }>(),
		user
			? scriptsTable()
					.select("url, metadata!inner(categories)")
					.eq("is_granted", true)
					.order("url")
					.limit(MAX_SIDEBAR_SCRIPTS)
					.overrideTypes<SidebarScript[], { merge: false }>()
			: null,
		user
			? scriptsTable()
					.select("url, metadata!inner(categories), protected!inner(author)")
					.eq("protected.author", user.id)
					.order("url")
					.limit(MAX_SIDEBAR_SCRIPTS)
					.overrideTypes<SidebarScript[], { merge: false }>()
			: null,
		user
			? supabaseServer
					.schema("info")
					.from("messages")
					.select("id", { count: "exact", head: true })
					.is("read_at", null)
			: null,
		user
			? supabaseServer
					.schema("feedback")
					.from("report_unread")
					.select("report_id", { count: "exact", head: true })
			: null,
		user && profile?.role === "administrator"
			? supabaseAdmin()
					.schema("info")
					.from("messages")
					.select("id", { count: "exact", head: true })
					.eq("sent_by", user.id)
					.not("sender_unread", "is", null)
			: null
	])
	const pathOf = (s: SidebarScript) => scriptPath(s.url, s.metadata.categories)
	const paths = new Set([
		...(cached ?? []).map(pathOf),
		...[official, shared, own].flatMap((r) => (r?.data ?? []).map(pathOf))
	])
	const scripts = [...paths].sort((a, b) => a.localeCompare(b)).slice(0, MAX_SIDEBAR_SCRIPTS)

	return {
		locale: localeFrom(request),
		user: user?.id ?? null,
		expiresAt: session?.expires_at ?? null,
		profile,
		sidebarScripts: scripts,
		authoredScripts: (own?.data ?? []).map(pathOf),
		unreadMessages: unread?.count ?? 0,
		unreadReports: unreadReports?.count ?? 0,
		unreadReplies: unreadReplies?.count ?? 0
	}
}
