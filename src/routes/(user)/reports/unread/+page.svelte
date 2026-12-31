<script lang="ts">
	import { enhance } from "$app/forms"
	import Head from "#lib/components/Head.svelte"
	import InvolvementSelect from "../InvolvementSelect.svelte"
	import ReportRows from "../ReportRows.svelte"
	import ReportTabs from "../ReportTabs.svelte"

	const { data, form } = $props()

	const newest = $derived(Math.max(0, ...data.reports.map((report) => report.unread_message)))
	let marking = $state(false)
</script>

<Head title="Unread reports" description="Reports with something new." noindex />

<section class="mx-auto my-8 flex w-full max-w-5xl flex-col gap-6">
	<header class="flex flex-col gap-1">
		<h1 class="text-2xl font-bold">Reports</h1>
		<p class="nv-dim">New reports, replies and status changes you haven't seen.</p>
	</header>

	<ReportTabs active="unread" search={data.involves === "me" ? "" : `?involves=${data.involves}`} />

	<div class="flex flex-wrap items-end gap-3">
		<form
			method="GET"
			class="flex max-w-[16rem] min-w-0 grow"
			data-sveltekit-keepfocus
			data-sveltekit-noscroll
			onchange={(e) => e.currentTarget.requestSubmit()}
		>
			<InvolvementSelect selected={data.involves} />
		</form>
		{#if data.reports.length}
			<form
				method="POST"
				action="?/read"
				class="ml-auto"
				use:enhance={() => {
					marking = true
					return async ({ update }) => {
						await update()
						marking = false
					}
				}}
			>
				{#each data.reports as report (report.id)}
					<input type="hidden" name="report" value={report.id} />
				{/each}
				<input type="hidden" name="up_to" value={newest} />
				<button type="submit" class="btn" disabled={marking}>mark all shown as read</button>
			</form>
		{/if}
	</div>
	{#if form?.message}<small class="text-error-400">{form.message}</small>{/if}

	{#if data.reports.length}
		<ReportRows reports={data.reports} kinds />
	{:else}
		<p class="nv-dim">{data.hidden ? "Nothing new here." : "Nothing new."}</p>
	{/if}
	{#if data.hidden && data.involves !== "all"}
		<p class="nv-dim">
			{data.hidden} more unread outside this filter, <a href="?involves=all">show everything</a>.
		</p>
	{/if}
</section>
