<script lang="ts">
	import { fmt } from "#lib/format.svelte.js"
	import Head from "#lib/components/Head.svelte"

	const { data } = $props()

	const sum = (rows: { cents: number | null }[]) => rows.reduce((total, row) => total + (row.cents ?? 0), 0)

	const monthName = (month: string) =>
		new Date(month).toLocaleDateString(fmt.locale, { month: "long", year: "numeric", timeZone: "UTC" })
</script>

<Head title="Payments" description="What users have paid for CREDIT and what our wallets hold." noindex />

<header>
	<h1 class="text-2xl font-bold">Payments</h1>
	<p class="nv-dim">Money received for CREDIT. Unpaid and expired invoices are left out.</p>
</header>

<section class="nv-float flex flex-col gap-3">
	<span class="nv-title">in our wallets</span>
	{#await data.wallets}
		<p class="nv-dim">Asking Bitcart…</p>
	{:then wallets}
		{#if !wallets.balances}
			<small class="text-error-400">{wallets.message}</small>
		{:else if wallets.balances.length}
			{@const missing = wallets.balances.filter((row) => row.cents === null)}
			<span>
				<b class="text-2xl">≈ {fmt.eur(sum(wallets.balances), true)}</b>
				{#if missing.length}
					<span class="nv-dim">without {missing.map((row) => row.symbol).join(", ")}</span>
				{/if}
			</span>
			<table class="nv-table text-sm">
				<thead>
					<tr>
						<th>Coin</th>
						<th>Wallet</th>
						<th>Balance</th>
						<th>Estimate</th>
					</tr>
				</thead>
				<tbody>
					{#each wallets.balances as row (row.id)}
						<tr>
							<td data-label="Coin">{row.symbol}</td>
							<td data-label="Wallet" class="break-all">{row.name}</td>
							<td data-label="Balance">
								{#if row.balance !== null}
									{fmt.number(row.balance, { maximumFractionDigits: 8 })}
								{:else}
									<span class="nv-dim">Bitcart can't read it</span>
								{/if}
							</td>
							<td data-label="Estimate" class="whitespace-nowrap">
								{#if row.cents !== null}
									≈ {fmt.eur(row.cents, true)}
								{:else}
									<span class="nv-dim">unknown</span>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
			<small class="nv-dim">Confirmed balances, at the current exchange rate.</small>
		{:else}
			<p class="nv-dim">Bitcart has no wallets.</p>
		{/if}
	{/await}
</section>

{#if data.total?.payments}
	<section class="nv-float flex flex-col gap-1">
		<span class="nv-title">all time</span>
		<span class="text-2xl font-bold">{fmt.eur(data.total.amount, true)}</span>
		<span>
			<b>{fmt.number(data.total.payments)}</b> payments ·
			<b>{fmt.number(data.total.payers)}</b> people ·
			<b>{fmt.credits(data.total.bonus)}</b> given as top-up bonus
		</span>
	</section>

	<section class="nv-float flex flex-col gap-3">
		<span class="nv-title">by month</span>
		<table class="nv-table text-sm">
			<thead>
				<tr>
					<th>Month</th>
					<th>Paid</th>
					<th>Payments</th>
					<th>People</th>
					<th>Bonus</th>
				</tr>
			</thead>
			<tbody>
				{#each data.months as row (row.month)}
					<tr>
						<td data-label="Month">{monthName(row.month)}</td>
						<td data-label="Paid" class="whitespace-nowrap">{fmt.eur(row.amount, true)}</td>
						<td data-label="Payments">{fmt.number(row.payments)}</td>
						<td data-label="People">{fmt.number(row.payers)}</td>
						<td data-label="Bonus" class="whitespace-nowrap">{fmt.credits(row.bonus)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<small class="nv-dim">Months are in UTC.</small>
	</section>

	<section class="nv-float flex flex-col gap-3">
		<span class="nv-title">recent payments</span>
		<table class="nv-table text-sm">
			<thead>
				<tr>
					<th>User</th>
					<th>Paid</th>
					<th>Received</th>
					<th>Through</th>
					<th>Date</th>
				</tr>
			</thead>
			<tbody>
				{#each data.recent as row (row.id)}
					<tr>
						<td data-label="User" class="break-all">
							<a class="underline" href="/admin?user={row.user_id}">{row.user}</a>
						</td>
						<td data-label="Paid" class="whitespace-nowrap">{fmt.eur(row.amount, true)}</td>
						<td data-label="Received" class="whitespace-nowrap">{fmt.credits(row.microcredits)}</td>
						<td data-label="Through">{row.provider}</td>
						<td data-label="Date">{row.paid_at ? fmt.dateTime(row.paid_at) : ""}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
{:else}
	<p class="nv-dim">Nobody has paid yet.</p>
{/if}
