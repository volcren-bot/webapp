<script lang="ts">
	import { KIND_PATHS, type ReportKind } from "#lib/feedback"
	import { page } from "$app/state"

	const { active, search = "" }: { active: ReportKind | "unread"; search?: string } = $props()

	const unread = $derived(page.data.unreadReports)
	const involves = $derived(page.url.searchParams.get("involves"))
	const tabs = $derived([
		{ id: "feature", href: KIND_PATHS.feature + search, label: "feature requests" },
		{ id: "bug", href: KIND_PATHS.bug + search, label: "bug reports" },
		{
			id: "unread",
			href: `/reports/unread${involves ? `?${new URLSearchParams({ involves })}` : ""}`,
			label: unread ? `unread (${unread})` : "unread"
		}
	])
</script>

<nav class="nv-bufferline nv-tabs" aria-label="Reports">
	{#each tabs as tab (tab.id)}
		<a
			href={tab.href}
			class="nv-tab"
			class:active={tab.id === active}
			aria-current={tab.id === active ? "page" : undefined}>{tab.label}</a
		>
	{/each}
</nav>
