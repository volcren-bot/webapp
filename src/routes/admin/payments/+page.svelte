<script lang="ts">
	import { fmt } from "#lib/format.svelte.js"
	import Head from "#lib/components/Head.svelte"

	const { data } = $props()

	const monthName = (month: string) =>
		new Date(month).toLocaleDateString(fmt.locale, { month: "long", year: "numeric", timeZone: "UTC" })
</script>

<Head title="Payments" description="What users have paid for CREDIT." noindex />

<header>
	<h1 class="text-2xl font-bold">Payments</h1>
	<p class="nv-dim">Money received for CREDIT. Unpaid and expired invoices are left out.</p>
</header>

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
