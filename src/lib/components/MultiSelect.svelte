<script lang="ts" generics="T extends string">
	type Option = { value: T; label: string; color?: string }

	const {
		name,
		label,
		options,
		selected,
		none = "any"
	}: { name: string; label: string; options: Option[]; selected: T[]; none?: string } = $props()

	let open = $state(false)
	let root = $state<HTMLDetailsElement>()

	const summary = $derived(
		options
			.filter((option) => selected.includes(option.value))
			.map((option) => option.label)
			.join(", ") || none
	)
</script>

<svelte:window
	onpointerdown={(e) => {
		if (open && !root?.contains(e.target as Node)) open = false
	}}
	onkeydown={(e) => {
		if (e.key === "Escape") open = false
	}}
/>

<div class="label min-w-0 grow basis-40">
	<span class="label-text">{label}</span>
	<details class="relative" bind:open bind:this={root}>
		<summary class="input flex w-full cursor-pointer list-none items-center gap-2">
			<span class="truncate">{summary}</span>
			<span aria-hidden="true" class="nv-dim ml-auto">{open ? "▴" : "▾"}</span>
		</summary>
		<div
			class="absolute top-full right-0 left-0 z-20 mt-1 flex max-h-72 flex-col gap-1 overflow-y-auto rounded-md border border-(--tn-blue) bg-(--tn-bg-float) p-2 shadow-xl"
		>
			{#each options as option (option.value)}
				<label class="flex cursor-pointer items-center gap-2">
					<input type="checkbox" {name} value={option.value} checked={selected.includes(option.value)} />
					<span style:color={option.color}>{option.label}</span>
				</label>
			{/each}
		</div>
	</details>
</div>
