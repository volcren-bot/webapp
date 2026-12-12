<script lang="ts">
	import { fmt } from "#lib/format.svelte.js"
	import { creditSource } from "#lib/utils"

	type Entry = {
		id: number
		kind: string
		amount: number
		balance_after: number
		note: string | null
		fee: number
		bonus: number
		created_at: string
		provider: string | null
		topupBonus: number
		grantedBy?: string | null
	}

	const { entries }: { entries: Entry[] } = $props()
</script>

<ul class="flex flex-col gap-1">
	{#each entries as entry (entry.id)}
		<li class="flex justify-between gap-4">
			<span>
				<span class="nv-dim">{fmt.dateTime(entry.created_at)} ·</span>
				{creditSource(entry)}
				{#if entry.topupBonus}
					<span class="nv-dim">(incl. {fmt.credits(entry.topupBonus)} bonus)</span>
				{/if}
				{#if entry.fee}
					<span class="nv-dim">(incl. {fmt.credits(entry.fee)} extra-session fee)</span>
				{/if}
				{#if entry.kind !== "topup" && entry.kind !== "referral" && entry.bonus}
					<span class="nv-dim">({fmt.credits(-entry.bonus)} of it bonus CREDIT)</span>
				{/if}
				{#if entry.note}<span class="nv-dim">({entry.note})</span>{/if}
				{#if entry.grantedBy}<span class="nv-dim">by {entry.grantedBy}</span>{/if}
			</span>
			<span
				class="shrink-0 text-right whitespace-nowrap {entry.amount < 0
					? 'text-error-400'
					: 'text-success-400'}"
			>
				{entry.amount > 0 ? "+" : ""}{fmt.credits(entry.amount)}
				<span class="nv-dim">→ {fmt.credits(entry.balance_after, true)}</span>
			</span>
		</li>
	{/each}
</ul>
