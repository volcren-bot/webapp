<script lang="ts">
	import { goto } from "$app/navigation"
	import { page } from "$app/state"
	import Head from "#lib/components/Head.svelte"
	import { fmt } from "#lib/format.svelte.js"
	import { withParam } from "#lib/utils"

	const { data } = $props()
	const script = $derived(data.script)
	const shown = $derived(data.shown)
	const hidden = $derived(
		shown?.view && "rows" in shown.view ? shown.view.rows.filter((row) => row.hidden).length : 0
	)

	const CHANGE_COLORS = { added: "var(--tn-green)", removed: "var(--tn-red)", changed: "var(--tn-yellow)" }
	const SIGNS = { same: " ", added: "+", removed: "-", gap: " " }

	const revisions = $derived(
		shown && !data.revisions.some((r) => r.revision === shown.revision)
			? [...data.revisions, { revision: shown.revision, status: shown.status }]
			: data.revisions
	)
	const label = (r: { revision: number; status: string }) =>
		r.status !== "live" ? r.status : r.revision === script.revision ? "live" : "published"
</script>

<Head title="{script.title}: code" description="Source code of {script.title}" noindex />

<div class="nv-float flex flex-col gap-3">
	<span class="nv-title">code</span>
	{#if !shown}
		<p class="nv-dim">This script has no revisions yet.</p>
	{:else}
		<div class="flex flex-wrap items-center gap-x-4 gap-y-2">
			<label class="flex items-center gap-2">
				revision
				<select
					class="input w-auto"
					value={shown.revision}
					onchange={(e) => goto(`?revision=${e.currentTarget.value}`, { reset: false })}
				>
					{#each revisions as r (r.revision)}
						<option value={r.revision}>#{r.revision} {label(r)}</option>
					{/each}
				</select>
			</label>
			{#if shown.comparing}
				<a href={withParam(page.url, "changes", null)} data-sveltekit-preload-data="tap">show whole files</a>
			{:else if shown.previous !== null}
				<a href={withParam(page.url, "changes", "1")} data-sveltekit-preload-data="tap"
					>changes since #{shown.previous}</a
				>
			{/if}
			<a href="/api/scripts/{script.id}/revisions/{shown.revision}/files" class="btn" data-sveltekit-reload
				>download</a
			>
			<span class="nv-dim ml-auto">{fmt.dateTime(shown.createdAt)}</span>
		</div>

		{#if shown.files.length}
			<nav class="flex max-h-48 flex-wrap gap-x-4 gap-y-1 overflow-y-auto text-sm" aria-label="Files">
				{#each shown.files as file (file.name)}
					<a
						href={withParam(page.url, "file", file.name)}
						class:font-bold={file.name === shown.file}
						aria-current={file.name === shown.file ? "page" : undefined}
						data-sveltekit-noscroll
						data-sveltekit-preload-data="tap"
						>{file.name}{#if file.change}<span style="color: {CHANGE_COLORS[file.change]}"
								>&nbsp;{file.change}</span
							>{/if}</a
					>
				{/each}
			</nav>
		{:else if shown.comparing}
			<p class="nv-dim">Nothing changed since #{shown.previous}.</p>
		{/if}

		{#if hidden}
			<p class="text-(--tn-orange)">
				{hidden} line{hidden === 1 ? " has" : "s have"} invisible characters, written here as ⟨U+…⟩. They can make
				code look different from what it does.
			</p>
		{/if}
		{#if shown.view && "problem" in shown.view}
			<p class="nv-dim">
				{shown.view.problem === "large"
					? "This file is too large to show here. Download the revision to read it."
					: "These versions differ too much to compare here. Show the whole files instead."}
			</p>
		{:else if shown.view}
			<div class="code text-sm">
				{#each shown.view.rows as row, i (i)}
					<div class="row {row.kind}" class:hidden-characters={row.hidden}>
						{#if row.kind === "gap"}
							<span class="gap-mark nv-dim">⋯</span>
						{:else}
							{#if shown.comparing}<span class="number" data-line={row.old ?? ""}></span>{/if}
							<span class="number" data-line={row.new ?? ""}></span>
							{#if shown.comparing}<span class="sign" data-sign={SIGNS[row.kind]}></span>{/if}
							<code>{row.text}</code>
						{/if}
					</div>
				{/each}
			</div>
		{/if}
	{/if}
</div>

<style>
	.code {
		border-top: 1px solid var(--tn-bg-hl);
		padding-top: 0.75rem;
	}
	.row {
		display: flex;
		align-items: baseline;
		content-visibility: auto;
		contain-intrinsic-height: auto 1.25rem;
	}
	.number {
		flex: none;
		width: 3.5rem;
		padding-right: 1rem;
		text-align: right;
		color: var(--tn-comment);
	}
	.number::before {
		content: attr(data-line);
	}
	.sign {
		flex: none;
		width: 1.25rem;
		white-space: pre;
	}
	.sign::before {
		content: attr(data-sign);
	}
	.gap-mark {
		padding-left: 2.5rem;
	}
	code {
		flex: 1;
		min-width: 0;
		min-height: 1.25rem;
		padding: 0;
		background: none;
		color: inherit;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		tab-size: 4;
	}
	.added {
		background: color-mix(in oklch, var(--tn-green) 15%, transparent);
	}
	.removed {
		background: color-mix(in oklch, var(--tn-red) 15%, transparent);
	}
	.hidden-characters {
		outline: 1px solid var(--tn-orange);
	}
</style>
