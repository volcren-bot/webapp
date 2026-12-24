<script lang="ts">
	import { fmt } from "#lib/format.svelte.js"
	import Head from "#lib/components/Head.svelte"

	const { data } = $props()

	const rating = (average: number) =>
		fmt.number(average, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
</script>

<Head title="Ratings" description="How users rate every script." noindex />

<header>
	<h1 class="text-2xl font-bold">Ratings</h1>
	<p class="nv-dim">The average of the scores users gave each script in the loader, best first.</p>
</header>

{#if data.scripts.length}
	<section class="nv-float flex flex-col gap-3">
		<span class="nv-title">scripts</span>
		<table class="nv-table text-sm">
			<thead>
				<tr>
					<th>Script</th>
					<th>Rating</th>
					<th>Scores</th>
				</tr>
			</thead>
			<tbody>
				{#each data.scripts as row (row.script_id)}
					<tr>
						<td data-label="Script" class="break-words">
							<a class="underline" href="/scripts/{row.url}/feedback">{row.title}</a>
						</td>
						<td data-label="Rating" class="whitespace-nowrap">
							{#if row.count}
								<b>{rating(row.average)}</b>/10
							{:else}
								<span class="nv-dim">not rated</span>
							{/if}
						</td>
						<td data-label="Scores">{fmt.number(row.count)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
{:else}
	<p class="nv-dim">There are no scripts yet.</p>
{/if}
