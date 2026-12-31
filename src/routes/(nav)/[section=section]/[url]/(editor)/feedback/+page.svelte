<script lang="ts">
	import { fmt } from "#lib/format.svelte.js"
	import Head from "#lib/components/Head.svelte"

	const { data } = $props()
	const script = $derived(data.script)
</script>

<Head title="{script.title}: feedback" description="Feedback on {script.title}" noindex />

<div class="nv-float flex flex-col gap-3">
	<span class="nv-title">feedback</span>
	<p class="nv-dim">
		Users score scripts from 1 to 10 and report bugs from the loader, and request features here. Scores are
		internal and anonymous: you see the distribution, moderators the rest.
	</p>
	{#if data.count}
		<p>
			<b>{fmt.number(data.average ?? 0, { maximumFractionDigits: 2 })}</b>
			<span class="nv-dim">average from {fmt.number(data.count)} score{data.count === 1 ? "" : "s"}</span>
		</p>
		{@const most = Math.max(...data.histogram, 1)}
		<ol class="grid grid-cols-10 items-end gap-1 text-center text-xs" aria-label="Score distribution">
			{#each data.histogram as votes, i (i)}
				<li class="flex flex-col items-center gap-1">
					<span class="nv-dim">{votes || ""}</span>
					<span
						class="w-full rounded-sm bg-(--tn-blue)"
						style="height: {Math.max((votes / most) * 4, votes ? 0.25 : 0.0625)}rem"
						title="{votes} × {i + 1}"
					></span>
					<span>{i + 1}</span>
				</li>
			{/each}
		</ol>
	{:else}
		<p class="nv-dim">No scores yet.</p>
	{/if}
	<p>
		<a href="/reports/bugs?script={script.id}&target=script&involves=all">
			{fmt.number(data.bugs)} open bug report{data.bugs === 1 ? "" : "s"}</a
		>,
		<a href="/reports/features?script={script.id}&target=script&involves=all">
			{fmt.number(data.features)} open feature request{data.features === 1 ? "" : "s"}</a
		>
		{#if data.total > data.bugs + data.features}
			<span class="nv-dim">({fmt.number(data.total)} in all)</span>
		{/if}
	</p>
</div>
