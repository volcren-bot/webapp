<script lang="ts">
	import { fmt } from "#lib/format.svelte.js"
	import Head from "#lib/components/Head.svelte"
	import MultiSelect from "#lib/components/MultiSelect.svelte"
	import {
		KIND_LABELS,
		KIND_PATHS,
		REPORT_STATUSES,
		REPORT_TARGETS,
		reportSubject,
		STATUS_COLORS,
		STATUS_LABELS,
		TARGET_LABELS,
		type ReportKind
	} from "#lib/feedback"
	import { page } from "$app/state"
	import { withParam } from "#lib/utils"
	import type { PageData } from "./bugs/$types"

	const { data, kind }: { data: PageData; kind: ReportKind } = $props()

	const tabs: { kind: ReportKind; label: string }[] = [
		{ kind: "feature", label: "feature requests" },
		{ kind: "bug", label: "bug reports" }
	]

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
			Yours, those on your scripts and those assigned to you.
			{#if data.filter.script}
				Showing <b class="text-(--tn-fg)">{data.scriptTitle ?? "one script"}</b> only,
				<a href={withParam(page.url, "script", null)}>show all</a>.
			{/if}
		</p>
	</header>

	<nav class="nv-bufferline nv-tabs" aria-label="Reports">
		{#each tabs as tab (tab.kind)}
			{@const active = tab.kind === kind}
			<a
				href="{KIND_PATHS[tab.kind]}{page.url.search}"
				class="nv-tab"
				class:active
				aria-current={active ? "page" : undefined}>{tab.label}</a
			>
		{/each}
	</nav>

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
		<ul class="flex flex-col gap-2">
			{#each data.reports as report (report.id)}
				{@const attachments = [
					report.has_log && "log",
					report.has_agent_log && "agent log",
					report.has_snapshot && "snapshot",
					report.has_diagnostics && "diagnostics",
					report.has_settings && "settings"
				].filter(Boolean)}
				<li>
					<a
						href="/reports/{report.id}"
						class="flex flex-col gap-1 rounded-md border border-(--tn-bg-hl) bg-(--tn-bg-float) px-4 py-3 text-sm text-(--tn-fg) hover:border-(--tn-blue) hover:no-underline"
					>
						<div class="flex flex-wrap items-baseline gap-x-3">
							<span class="font-bold text-(--tn-blue)">{reportSubject(report)}</span>
							{#if report.target !== "script" && report.script_title}
								<span class="nv-dim">from {report.script_title}</span>
							{/if}
							{#if report.revision}<span class="nv-dim">#{report.revision}</span>{/if}
							<span style="color: {STATUS_COLORS[report.status]}">{STATUS_LABELS[report.status]}</span>
							<span class="nv-dim">by {report.username}</span>
							{#if report.assignee}<span class="nv-dim">→ {report.assignee}</span>{/if}
							<span class="nv-dim ml-auto">{fmt.dateTime(report.created_at)}</span>
						</div>
						<p class="truncate">
							{report.description || "No description."}
						</p>
						{#if attachments.length}
							<p class="nv-dim">{attachments.join(", ")}</p>
						{/if}
					</a>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="nv-dim">No {KIND_LABELS[kind]}s match.</p>
	{/if}
</section>
