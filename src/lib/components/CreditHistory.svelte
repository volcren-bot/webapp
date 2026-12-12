<script lang="ts">
	import { fmt } from "#lib/format.svelte.js"
	import { creditSource } from "#lib/utils"
	import type { HistoryLine } from "#lib/server/history.server"

	const { lines }: { lines: HistoryLine[] } = $props()

	const duration = (minutes: number) =>
		minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
</script>

<ul class="flex flex-col gap-2 @lg:gap-1">
	{#each lines as line (`${line.type}:${line.id}`)}
		<li class="flex flex-col @lg:flex-row @lg:justify-between @lg:gap-4">
			<span>
				<span class="nv-dim">{fmt.dateTime(line.at)} ·</span>
				{#if line.type === "session"}
					{#if line.url}<a href="/scripts/{line.url}">{line.title}</a>{:else}{line.title}{/if}
					<span class="nv-dim">
						for {duration(line.minutes)}{line.ended_at ? "" : ", still running"}
					</span>
				{:else}
					{creditSource(line)}
					{#if line.topupBonus}
						<span class="nv-dim">(incl. {fmt.credits(line.topupBonus)} bonus)</span>
					{/if}
					{#if line.note}<span class="nv-dim">({line.note})</span>{/if}
					{#if line.grantedBy}<span class="nv-dim">by {line.grantedBy}</span>{/if}
				{/if}
				{#if line.fee}
					<span class="nv-dim">(incl. {fmt.credits(line.fee)} extra-session fee)</span>
				{/if}
				{#if (line.type === "session" || (line.kind !== "topup" && line.kind !== "referral")) && line.bonus}
					<span class="nv-dim">({fmt.credits(-line.bonus)} of it bonus CREDIT)</span>
				{/if}
			</span>
			<span
				class="shrink-0 whitespace-nowrap @lg:text-right {line.amount < 0
					? 'text-error-400'
					: 'text-success-400'}"
			>
				{line.amount > 0 ? "+" : ""}{fmt.credits(line.amount)}
				{#if line.type === "ledger"}
					<span class="nv-dim">→ {fmt.credits(line.balance_after, true)}</span>
				{/if}
			</span>
		</li>
	{/each}
</ul>
