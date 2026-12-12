<script lang="ts">
	import { fmt } from "#lib/format.svelte.js"
	import Head from "#lib/components/Head.svelte"
	import { enhance } from "$app/forms"
	import { MICROCREDITS_PER_CREDIT } from "#lib/credits"

	const { data, form } = $props()
</script>

<Head title="Adjustments" description="Add or remove a user's CREDIT." noindex />

<header>
	<h1 class="text-2xl font-bold">Adjust CREDIT</h1>
	<p class="nv-dim">Every change is recorded with your name and the note.</p>
</header>

<form class="nv-float flex flex-col gap-3" method="POST" action="?/adjust" use:enhance>
	<span class="nv-title">adjustment</span>

	{#if form?.message}
		<small class={form.ok ? "text-success-400" : "text-error-400"}>{form.message}</small>
	{/if}

	<label class="label">
		<span class="label-text">user UUID</span>
		<input class="input" name="user" required />
	</label>
	<label class="label">
		<span class="label-text"
			>amount <span class="nv-dim"
				>negative to remove, {fmt.number(MICROCREDITS_PER_CREDIT)} = {fmt.credits(
					MICROCREDITS_PER_CREDIT
				)}</span
			></span
		>
		<input class="input" name="amount" type="number" step="1" required />
	</label>
	<label class="label">
		<span class="label-text">note</span>
		<input class="input" name="note" required />
	</label>

	<button type="submit" class="btn mt-1 self-start">apply</button>
</form>

{#if data.adjustments.length}
	<section class="nv-float">
		<span class="nv-title">recent adjustments</span>
		<ul class="flex flex-col gap-2">
			{#each data.adjustments as row (row.id)}
				<li class="flex flex-col">
					<span>
						<span class="nv-dim">{fmt.dateTime(row.created_at)} ·</span>
						<a class="underline" href="/admin?user={row.user_id}">{row.user}</a>
						<span class="nv-dim break-all">({row.user_id})</span>:
						<span class={row.amount < 0 ? "text-error-400" : "text-success-400"}
							>{row.amount > 0 ? "+" : ""}{fmt.credits(row.amount)}</span
						>
					</span>
					<small class="nv-dim">by {row.admin ?? "unknown"} · {row.note}</small>
				</li>
			{/each}
		</ul>
	</section>
{/if}
