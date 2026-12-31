<script lang="ts">
	import Head from "#lib/components/Head.svelte"
	import MultiSelect from "#lib/components/MultiSelect.svelte"
	import InvolvementSelect from "./InvolvementSelect.svelte"
	import ReportRows from "./ReportRows.svelte"
	import ReportTabs from "./ReportTabs.svelte"
	import {
		KIND_LABELS,
		KIND_PATHS,
		REPORT_STATUSES,
		REPORT_TARGETS,
		STATUS_COLORS,
		STATUS_LABELS,
		TARGET_LABELS,
		type Involvement,
		type ReportKind
	} from "#lib/feedback"
	import { page } from "$app/state"
	import { withParam } from "#lib/utils"
	import type { PageData } from "./bugs/$types"

	const { data, kind }: { data: PageData; kind: ReportKind } = $props()

	const SHOWN: Record<Involvement, string> = {
		me: "Yours, those on your scripts and those assigned to you.",
		others: "Those that aren't yours, on your scripts or assigned to you.",
		all: "Every report you can see."
	}

	let search = $state<HTMLInputElement>()
</script>

<Head
	title={kind === "bug" ? "Bug reports" : "Feature requests"}
	description={kind === "bug" ? "Bug reports." : "Feature requests."}
	noindex
/>

<section class="mx-auto my-8 flex w-full max-w-5xl flex-col gap-6">
	<header class="flex flex-col gap-1">
		<h1 class="text-2xl font-bold">Reports</h1>
		<p class="nv-dim">
			{SHOWN[data.filter.involves]}
			{#if data.filter.script}
				Showing <b class="text-(--tn-fg)">{data.scriptTitle ?? "one script"}</b> only,
				<a href={withParam(page.url, "script", null)}>show all</a>.
			{/if}
		</p>
	</header>

	<ReportTabs active={kind} search={page.url.search} />

	<form
		method="GET"
		class="flex flex-wrap items-end gap-3"
		role="search"
		data-sveltekit-keepfocus
		data-sveltekit-noscroll
		onchange={(e) => {
			if (e.target !== search) e.currentTarget.requestSubmit()
		}}
	>
		{#if data.filter.script}
			<input type="hidden" name="script" value={data.filter.script} />
		{/if}
		<label class="label min-w-0 grow basis-60">
			<span class="label-text">search</span>
			<input
				class="input w-full"
				name="q"
				bind:this={search}
				type="search"
				maxlength="100"
				value={data.filter.q}
				placeholder="description, script or user"
			/>
		</label>
		<InvolvementSelect selected={data.filter.involves} />
		<MultiSelect
			name="target"
			label="about"
			options={REPORT_TARGETS.map((target) => ({ value: target, label: TARGET_LABELS[target] }))}
			selected={data.filter.targets}
		/>
		<MultiSelect
			name="status"
			label="status"
			options={REPORT_STATUSES.map((status) => ({
				value: status,
				label: STATUS_LABELS[status],
				color: STATUS_COLORS[status]
			}))}
			selected={data.filter.statuses}
		/>
		<a class="btn" href="{KIND_PATHS[kind]}/new">new {KIND_LABELS[kind]}</a>
	</form>

	{#if data.reports.length}
		<ReportRows reports={data.reports} />
	{:else}
		<p class="nv-dim">No {KIND_LABELS[kind]}s match.</p>
	{/if}
</section>
