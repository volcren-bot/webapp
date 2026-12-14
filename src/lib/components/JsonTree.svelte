<script lang="ts">
	import JsonTree from "./JsonTree.svelte"

	const { value, name }: { value: unknown; name?: string | number } = $props()

	const isArray = $derived(Array.isArray(value))
	const entries = $derived(
		value !== null && typeof value === "object" ? Object.entries(value as Record<string, unknown>) : null
	)
	const [open, close] = $derived(isArray ? ["[", "]"] : ["{", "}"])
	const count = $derived(
		entries ? `${entries.length} ${isArray ? "item" : "key"}${entries.length === 1 ? "" : "s"}` : ""
	)
	const isRow = $derived(
		typeof name === "number" &&
			!isArray &&
			!!entries?.length &&
			entries.every(([, child]) => child === null || typeof child !== "object")
	)

	const tone = (scalar: unknown) =>
		typeof scalar === "string"
			? "text-(--tn-green)"
			: typeof scalar === "number"
				? "text-(--tn-orange)"
				: typeof scalar === "boolean"
					? "text-(--tn-purple)"
					: "text-(--tn-comment)"
</script>

{#snippet key(of: string | number)}
	<span class={typeof of === "number" ? "text-(--tn-comment)" : "text-(--tn-blue)"}
		>{typeof of === "number" ? of : JSON.stringify(of)}</span
	><span class="pr-[0.5rem] text-(--tn-fg-dark)">:</span>
{/snippet}

{#snippet label()}
	{#if name !== undefined}{@render key(name)}{/if}
{/snippet}

{#snippet scalar(of: unknown)}
	<span class="break-all {tone(of)}">{of === undefined ? "null" : JSON.stringify(of)}</span>
{/snippet}

{#if entries && isRow}
	<div class="pl-[0.9rem]">
		{@render label()}<span class="text-(--tn-fg-dark)">{open}</span>
		{#each entries as [field, child], i (field)}
			{@render key(field)}{@render scalar(child)}{#if i < entries.length - 1}<span
					class="pr-[0.5rem] text-(--tn-fg-dark)">,</span
				>{/if}
		{/each}
		<span class="text-(--tn-fg-dark)">{close}</span>
	</div>
{:else if entries && entries.length}
	<details class="group">
		<summary class="cursor-pointer rounded-sm hover:bg-(--tn-bg-hl)">
			{@render label()}<span class="text-(--tn-fg-dark)">{open}</span><span class="group-open:hidden"
				><span class="text-(--tn-comment)">…</span><span class="text-(--tn-fg-dark)">{close}</span>
				<span class="text-(--tn-comment)">{count}</span></span
			>
		</summary>
		<div class="ml-[0.3rem] border-l border-(--tn-bg-hl) pl-4">
			{#each entries as [field, child] (field)}
				<JsonTree value={child} name={isArray ? Number(field) : field} />
			{/each}
		</div>
		<span class="text-(--tn-fg-dark)">{close}</span>
	</details>
{:else}
	<div class="pl-[0.9rem]">
		{@render label()}{#if entries}<span class="text-(--tn-fg-dark)">{open}{close}</span
			>{:else}{@render scalar(value)}{/if}
	</div>
{/if}
