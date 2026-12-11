<script lang="ts">
	import CopyButton from "#lib/components/CopyButton.svelte"
	import type { parseLog } from "#lib/log"

	const { title, log }: { title: string; log: ReturnType<typeof parseLog> | null } = $props()

	let stamps = $state(true)
	let tag = $state("")
	const shown = $derived(
		log?.entries
			.filter((entry) => !tag || entry.tag === tag)
			.map((entry) => (stamps ? entry.stamp : "") + entry.text)
			.join("\n")
	)
</script>

<div class="nv-float flex flex-col gap-2">
	<div class="flex flex-wrap items-center gap-x-4 gap-y-2">
		<span class="nv-title">{title}</span>
		{#if log}
			{#if log.tags.length}
				<select class="input w-auto" bind:value={tag} aria-label="{title} tag">
					<option value="">all tags</option>
					{#each log.tags as name (name)}
						<option value={name}>{name}</option>
					{/each}
				</select>
			{/if}
			<label class="flex h-[2.25em] cursor-pointer items-center gap-2">
				<input type="checkbox" bind:checked={stamps} />
				<span>timestamps</span>
			</label>
			<span class="ml-auto"><CopyButton text={shown ?? ""} /></span>
		{/if}
	</div>
	{#if log}
		<pre class="max-h-[40rem] overflow-auto rounded-md bg-(--tn-bg-dark) px-3 py-2 text-sm"><code
				>{shown}</code
			></pre>
	{:else}
		<p class="nv-dim">None.</p>
	{/if}
</div>
