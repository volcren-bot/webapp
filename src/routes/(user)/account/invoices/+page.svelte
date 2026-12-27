<script lang="ts">
	import { fmt } from "#lib/format.svelte.js"
	import Head from "#lib/components/Head.svelte"

	const { data } = $props()

	const filtered = $derived(Object.values(data.filters).some(Boolean))

	const pageLink = (page: number) =>
		`/account/invoices?${new URLSearchParams({ ...data.filters, page: String(page) })}`
</script>

<Head title="Invoices" description="Your invoices and receipts." noindex />

<form class="nv-float flex flex-wrap items-end gap-3" method="GET">
	<span class="nv-title">filter</span>
	<label class="label w-auto">
		<span class="label-text">status</span>
		<select class="input" name="status" value={data.filters.status}>
			<option value="">all</option>
			<option value="paid">paid</option>
			<option value="unpaid">unpaid</option>
			<option value="expired">expired</option>
		</select>
	</label>
	<label class="label w-auto">
		<span class="label-text">from (UTC)</span>
		<input class="input" type="date" name="from" value={data.filters.from} />
	</label>
	<label class="label w-auto">
		<span class="label-text">to (UTC)</span>
		<input class="input" type="date" name="to" value={data.filters.to} />
	</label>
	<label class="label min-w-48 flex-1">
		<span class="label-text">invoice number</span>
		<input class="input" name="search" maxlength="64" autocomplete="off" value={data.filters.search} />
	</label>
	<div class="flex items-center gap-3">
		<button class="btn">filter</button>
		{#if filtered}<a href="/account/invoices">clear</a>{/if}
	</div>
</form>

<section class="nv-float">
	<span class="nv-title">invoices ({fmt.number(data.total)})</span>
	{#if data.invoices.length}
		<ul class="flex flex-col gap-2">
			{#each data.invoices as invoice (invoice.id)}
				<li class="flex flex-wrap items-baseline gap-x-4">
					<span class="nv-dim">{fmt.dateTime(invoice.created_at)}</span>
					<span>{fmt.eur(invoice.amount, true)}</span>
					<span class="nv-dim">{fmt.credits(invoice.microcredits)}</span>
					<span class="ml-auto">
						{#if invoice.status === "paid"}
							<span class="text-success-400">paid</span>
							<span class="nv-dim">·</span>
							<a href="/account/invoices/{invoice.id}">receipt</a>
						{:else if invoice.status === "pending"}
							unpaid <span class="nv-dim">·</span>
							<a href="/credits/{invoice.id}">pay</a>
						{:else}
							<span class="nv-dim">{invoice.status}</span>
						{/if}
					</span>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="nv-dim">{filtered ? "No invoices match these filters." : "You have no invoices yet."}</p>
	{/if}
	{#if data.pages > 1}
		<nav class="mt-4 flex justify-between" aria-label="Invoice pages">
			{#if data.page > 1}<a href={pageLink(data.page - 1)}>← newer</a>{:else}<span></span>{/if}
			<span class="nv-dim">{data.page} / {data.pages}</span>
			{#if data.page < data.pages}<a href={pageLink(data.page + 1)}>older →</a>{:else}<span></span>{/if}
		</nav>
	{/if}
</section>
