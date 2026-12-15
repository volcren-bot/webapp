<script lang="ts">
	import Head from "#lib/components/Head.svelte"
	import ReportRows from "../ReportRows.svelte"
	import ReportTabs from "../ReportTabs.svelte"

	const { data } = $props()
</script>

<Head title="Unread reports" description="Reports with something new." noindex />

<section class="mx-auto my-8 flex w-full max-w-5xl flex-col gap-6">
	<header class="flex flex-col gap-1">
		<h1 class="text-2xl font-bold">Reports</h1>
		<p class="nv-dim">New reports, replies and status changes you haven't seen.</p>
	</header>

	<ReportTabs active="unread" />

	{#if data.reports.length}
		<ReportRows reports={data.reports} kinds />
	{:else}
		<p class="nv-dim">Nothing new.</p>
	{/if}
</section>
