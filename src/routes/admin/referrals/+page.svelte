<script lang="ts">
	import { fmt } from "#lib/format.svelte.js"
	import Head from "#lib/components/Head.svelte"

	const { data } = $props()
</script>

<Head title="Referrals" description="How the referral program is going." noindex />

<header>
	<h1 class="text-2xl font-bold">Referrals</h1>
	<p class="nv-dim">Who invites people, who joined through an invite and what it brought in.</p>
</header>

{#if data.total?.invited}
	{@const t = data.total}
	<section class="nv-float flex flex-col gap-1">
		<span class="nv-title">all time</span>
		<span><b>{fmt.number(t.invited)}</b> people joined through <b>{fmt.number(t.referrers)}</b> inviters</span
		>
		<span>
			<b>{fmt.number(t.qualified)}</b> earned their inviter a reward for running scripts or topping up
		</span>
		<span><b>{fmt.number(t.payers)}</b> topped up, paying <b>{fmt.eur(t.paid, true)}</b> in all</span>
		<span><b>{fmt.credits(t.earned)}</b> paid to inviters</span>
		<span><b>{fmt.number(t.gifts)}</b> welcome gifts given</span>
		{#if t.invited > t.eligible}
			<span class="nv-dim">
				{fmt.number(t.invited - t.eligible)} joined with a Discord account too new to earn anything
			</span>
		{/if}
	</section>

	<section class="nv-float flex flex-col gap-3">
		<span class="nv-title">top inviters</span>
		<table class="nv-table text-sm">
			<thead>
				<tr>
					<th>User</th>
					<th>Invited</th>
					<th>Rewarded</th>
					<th>Topped up</th>
					<th>Invitees paid</th>
					<th>Earned</th>
				</tr>
			</thead>
			<tbody>
				{#each data.referrers as row (row.referrer)}
					<tr>
						<td data-label="User" class="break-all">
							<a class="underline" href="/admin?user={row.referrer}">{row.user}</a>
						</td>
						<td data-label="Invited">{fmt.number(row.invited)}</td>
						<td data-label="Rewarded">{fmt.number(row.qualified)}</td>
						<td data-label="Topped up">{fmt.number(row.payers)}</td>
						<td data-label="Invitees paid" class="whitespace-nowrap">{fmt.eur(row.paid, true)}</td>
						<td data-label="Earned" class="whitespace-nowrap">{fmt.credits(row.earned)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>

	<section class="nv-float flex flex-col gap-3">
		<span class="nv-title">recently joined</span>
		<table class="nv-table text-sm">
			<thead>
				<tr>
					<th>User</th>
					<th>Invited by</th>
					<th>Joined</th>
					<th>Progress</th>
					<th>Earned inviter</th>
				</tr>
			</thead>
			<tbody>
				{#each data.recent as row (row.id)}
					<tr>
						<td data-label="User" class="break-all">
							<a class="underline" href="/admin?user={row.invitee}">{row.user}</a>
						</td>
						<td data-label="Invited by" class="break-all">
							<a class="underline" href="/admin?user={row.referrer}">{row.inviter}</a>
						</td>
						<td data-label="Joined" class="whitespace-nowrap">{fmt.date(row.created_at)}</td>
						<td data-label="Progress">
							{#if !row.eligible}
								Discord account too new
							{:else}
								{fmt.number(row.scripts)} scripts{row.topped_up ? ", topped up" : ""}
							{/if}
						</td>
						<td data-label="Earned inviter" class="whitespace-nowrap">{fmt.credits(row.earned)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
{:else}
	<p class="nv-dim">Nobody has joined through an invite yet.</p>
{/if}
