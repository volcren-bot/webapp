<script lang="ts">
	import { fmt } from "#lib/format.svelte.js"
	import Head from "#lib/components/Head.svelte"
	import { enhance } from "$app/forms"
	import { untrack } from "svelte"
	import Clipboard from "@lucide/svelte/icons/clipboard"
	import ClipboardCheck from "@lucide/svelte/icons/clipboard-check"
	import { clipboard } from "#lib/clipboard.svelte.js"
	import CreditHistory from "#lib/components/CreditHistory.svelte"

	const { data, form } = $props()

	type Suggestion = { id: string; username: string; avatar: string }

	let query = $state(untrack(() => data.search))
	let suggestions = $state<Suggestion[]>([])
	let more = $state(false)
	let timer: ReturnType<typeof setTimeout>
	let controller: AbortController | undefined
	const clip = clipboard()

	// Waits for a pause in typing and drops stale requests, so a fast typist sends few queries
	function search() {
		clearTimeout(timer)
		controller?.abort()
		const q = query.trim()
		if (q.length < 2) {
			suggestions = []
			more = false
			return
		}
		timer = setTimeout(async () => {
			controller = new AbortController()
			try {
				const res = await fetch(`/admin/users?q=${encodeURIComponent(q)}`, {
					signal: controller.signal
				})
				if (!res.ok) return
				const body = await res.json()
				suggestions = body.users
				more = body.more
			} catch {
				// aborted by a newer keystroke, or offline
			}
		}, 250)
	}
</script>

<Head title="Admin" description="Find users, adjust their CREDIT, ban them and log in as them." noindex />

<form class="nv-float flex flex-col gap-3" method="GET">
	<span class="nv-title">find user</span>
	<label class="label">
		<span class="label-text">username, UUID or invoice ID</span>
		<input
			class="input"
			name="user"
			bind:value={query}
			oninput={search}
			maxlength="64"
			autocomplete="off"
			required
		/>
	</label>

	{#if suggestions.length}
		<ul class="flex flex-col gap-1">
			{#each suggestions as s (s.id)}
				<li>
					<a class="underline" href="/admin?user={s.id}">{s.username}</a>
					<span class="nv-dim break-all">({s.id})</span>
				</li>
			{/each}
		</ul>
	{:else if more}
		<small class="nv-dim">More than 5 matches, keep typing.</small>
	{/if}

	<button type="submit" class="btn self-start">search</button>
</form>

{#if data.inspected}
	{@const u = data.inspected}
	<section class="nv-float flex flex-col gap-1">
		<span class="nv-title">{u.username}</span>
		<span class="flex flex-wrap items-center gap-x-2">
			<span class="nv-dim">UUID</span>
			<span class="break-all">{u.id}</span>
			<button type="button" class="btn p-1" title="copy the UUID" onclick={() => clip.copy(u.id)}>
				{#if clip.copied === u.id}
					<ClipboardCheck class="size-3.5" />
				{:else}
					<Clipboard class="size-3.5" />
				{/if}
			</button>
		</span>
		<span><span class="nv-dim">email</span> {u.email ?? "none"}</span>
		<span><span class="nv-dim">role</span> {u.role}</span>
		<span><span class="nv-dim">joined</span> {fmt.dateTime(u.created_at)}</span>
		<span><span class="nv-dim">balance</span> {fmt.credits(u.microcredits, true)}</span>
		<span><span class="nv-dim">bonus</span> {fmt.credits(u.bonus, true)}</span>
		<span><span class="nv-dim">earnings</span> {fmt.credits(u.earnings)}</span>
		<span><span class="nv-dim">referred</span> {fmt.number(u.referrals)}</span>
		<span>
			<span class="nv-dim">status</span>
			{#if u.banned_at}
				<span class="text-error-400">banned {fmt.dateTime(u.banned_at)}</span>
			{:else}
				<span class="text-success-400">active</span>
			{/if}
		</span>

		<form class="mt-3 flex flex-col gap-2" method="POST" action="?/adjust" use:enhance>
			<input type="hidden" name="user" value={u.id} />
			<span class="nv-dim">adjust balance</span>
			{#if form?.message && "adjust" in form}
				<small class={"ok" in form ? "text-success-400" : "text-error-400"}>{form.message}</small>
			{/if}
			<div class="flex flex-wrap items-end gap-2">
				<label class="label">
					<span class="label-text"
						>CREDIT <span class="nv-dim">negative to remove, e.g. 5 or -2.50</span></span
					>
					<input class="input" name="credits" autocomplete="off" required />
				</label>
				<label class="label grow">
					<span class="label-text">note</span>
					<input class="input" name="note" required />
				</label>
				<button type="submit" class="btn">adjust</button>
			</div>
		</form>

		{#if u.role !== "administrator"}
			<form
				class="mt-3 flex flex-col gap-2"
				method="POST"
				use:enhance={({ action, cancel }) => {
					const verb = action.search === "?/unban" ? "Unban" : "Ban"
					if (!confirm(`${verb} ${u.username}?`)) cancel()
				}}
			>
				<input type="hidden" name="user" value={u.id} />
				<span class="nv-dim">ban</span>
				<small class="nv-dim">
					A banned user is signed out, their running scripts stop, and they can't sign in, run scripts or
					publish revisions. Their scripts stay up. Every ban and unban is recorded with your name and the
					reason.
				</small>
				{#if form?.message && "ban" in form}
					<small class={"ok" in form ? "text-success-400" : "text-error-400"}>{form.message}</small>
				{/if}
				<label class="label">
					<span class="label-text">reason</span>
					<input class="input" name="reason" maxlength="500" required />
				</label>
				<div class="flex flex-wrap gap-2">
					<button type="submit" class="btn btn-danger" formaction="?/ban">Ban {u.username}</button>
					<button type="submit" class="btn" formaction="?/unban">Unban {u.username}</button>
				</div>
			</form>

			<form class="mt-3 flex flex-col gap-2" method="POST" action="?/impersonate" use:enhance>
				<input type="hidden" name="user" value={u.id} />
				<small class="nv-dim">
					This replaces your own session. Log out and back in to return. Every login is recorded.
				</small>
				{#if form?.message && "login" in form}
					<small class="text-error-400">{form.message}</small>
				{/if}
				<button type="submit" class="btn self-start">Login as {u.username}</button>
			</form>
		{/if}
	</section>
	<section class="nv-float flex flex-col gap-3" id="invoices">
		<span class="nv-title">invoices</span>
		{#if u.invoices.length}
			<table class="nv-table text-sm">
				<thead>
					<tr>
						<th>Created</th>
						<th>Status</th>
						<th>Amount</th>
						<th>CREDIT</th>
						<th>Paid</th>
						<th>Invoice ID</th>
					</tr>
				</thead>
				<tbody>
					{#each u.invoices as row (row.id)}
						<tr class={{ "font-bold": data.search === row.provider_id || data.search === row.id }}>
							<td data-label="Created">{fmt.dateTime(row.created_at)}</td>
							<td data-label="Status">{row.status}</td>
							<td data-label="Amount" class="whitespace-nowrap">{fmt.eur(row.amount, true)}</td>
							<td data-label="CREDIT" class="whitespace-nowrap">{fmt.credits(row.microcredits)}</td>
							<td data-label="Paid">{row.paid_at ? fmt.dateTime(row.paid_at) : "no"}</td>
							<td data-label="Invoice ID">
								<span class="break-all">{row.provider_id}</span>
								<button
									type="button"
									class="btn p-1"
									title="copy the invoice ID"
									onclick={() => clip.copy(row.provider_id)}
								>
									{#if clip.copied === row.provider_id}
										<ClipboardCheck class="size-3.5" />
									{:else}
										<Clipboard class="size-3.5" />
									{/if}
								</button>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
			{#if u.invoiceCount > u.invoices.length}
				<small class="nv-dim">
					The newest {fmt.number(u.invoices.length)} of {fmt.number(u.invoiceCount)}.
				</small>
			{/if}
		{:else}
			<p class="nv-dim">No invoices yet.</p>
		{/if}
	</section>
	<section class="nv-float flex flex-col gap-2" id="history">
		<span class="nv-title">balance history</span>
		{#if u.history.length}
			<CreditHistory lines={u.history} />
		{:else}
			<p class="nv-dim">{u.historyFrom ? "No older transactions." : "No transactions yet."}</p>
		{/if}
		<div class="flex gap-4">
			{#if u.historyFrom}
				<a class="underline" href="/admin?user={u.id}#history">newest</a>
			{/if}
			{#if u.historyMore}
				<a
					class="underline"
					href="/admin?user={u.id}&before={encodeURIComponent(u.history.at(-1)?.at ?? '')}#history">older</a
				>
			{/if}
		</div>
	</section>
{:else if data.search}
	<small class="text-error-400">No user or invoice matches "{data.search}".</small>
{/if}

{#if data.bans.length}
	<section class="nv-float">
		<span class="nv-title">recent bans</span>
		<ul class="flex flex-col gap-2">
			{#each data.bans as row (row.id)}
				<li class="flex flex-col">
					<span>
						<span class="nv-dim">{fmt.dateTime(row.created_at)} ·</span>
						{row.user} <span class="nv-dim break-all">({row.user_id})</span>:
						<span class={row.banned ? "text-error-400" : "text-success-400"}
							>{row.banned ? "banned" : "unbanned"}</span
						>
					</span>
					<small class="nv-dim">by {row.admin} · {row.reason}</small>
				</li>
			{/each}
		</ul>
	</section>
{/if}

{#if data.impersonations.length}
	<section class="nv-float">
		<span class="nv-title">recent logins as users</span>
		<ul class="flex flex-col gap-2">
			{#each data.impersonations as row (row.id)}
				<li class="flex flex-col">
					<span>
						<span class="nv-dim">{fmt.dateTime(row.created_at)} ·</span>
						{row.user} <span class="nv-dim break-all">({row.user_id})</span>
					</span>
					<small class="nv-dim">by {row.admin}</small>
				</li>
			{/each}
		</ul>
	</section>
{/if}
