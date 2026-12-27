<script lang="ts">
	import { fmt } from "#lib/format.svelte.js"
	import Head from "#lib/components/Head.svelte"

	const { data } = $props()
	const receipt = $derived(data.receipt)

	const utc = (value: string) =>
		`${new Date(value).toLocaleString(fmt.locale, { timeZone: "UTC", dateStyle: "long", timeStyle: "short" })} UTC`
</script>

<Head title="Receipt {receipt.id.slice(0, 8)}" description="Payment receipt." noindex />

<div class="flex items-center justify-between gap-3">
	<a href="/account/invoices" class="nv-dim">← invoices</a>
	<button class="btn" onclick={() => window.print()}>print or save as PDF</button>
</div>

<article class="receipt nv-float flex flex-col gap-6">
	<header class="flex flex-wrap items-baseline justify-between gap-3">
		<h2 class="text-2xl font-bold">VOLCREN</h2>
		<p>Payment receipt</p>
	</header>
	<dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
		<dt>Invoice number</dt>
		<dd class="text-right break-all">{receipt.id}</dd>
		<dt>Payment reference</dt>
		<dd class="text-right break-all">{receipt.provider_id}</dd>
		<dt>Account</dt>
		<dd class="text-right break-all">{data.profile?.username || data.profile?.id}</dd>
		<dt>Created</dt>
		<dd class="text-right">{utc(receipt.created_at)}</dd>
		{#if receipt.paid_at}
			<dt>Paid</dt>
			<dd class="text-right">{utc(receipt.paid_at)}</dd>
		{/if}
		<dt>Payment method</dt>
		<dd class="text-right">Cryptocurrency</dd>
	</dl>
	<dl class="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 border-t border-current pt-4">
		<dt>Credits</dt>
		<dd class="text-right">{fmt.credits(receipt.microcredits - receipt.bonus)}</dd>
		{#if receipt.bonus}
			<dt>Bonus</dt>
			<dd class="text-right">{fmt.credits(receipt.bonus)}</dd>
		{/if}
		<dt class="font-bold">Total paid</dt>
		<dd class="text-right font-bold">{fmt.eur(receipt.amount, true)}</dd>
	</dl>
</article>

<style>
	@media print {
		:global(html),
		:global(body) {
			background: white;
		}
		:global(body) {
			visibility: hidden;
		}
		.receipt {
			visibility: visible;
			position: fixed;
			inset: 0 0 auto;
			border: none;
			background: white;
			color: black;
		}
		.receipt h2 {
			color: black;
		}
	}
</style>
