<script lang="ts">
	import { deserialize, enhance } from "$app/forms"
	import { invalidate } from "$app/navigation"
	import { fmt } from "#lib/format.svelte.js"
	import Head from "#lib/components/Head.svelte"

	const { data, form } = $props()
	const message = $derived(data.message)
	const newest = $derived(message.replies.findLast((r) => !r.from_team)?.id ?? 0)
	let sending = $state(false)

	async function markRead(upTo: number) {
		const body = new FormData()
		body.set("up_to", String(upTo))
		const response = await fetch("?/read", {
			method: "POST",
			body,
			headers: { "x-sveltekit-action": "true" }
		})
		if (deserialize(await response.text()).type === "success") await invalidate("app:messages")
	}

	$effect(() => {
		if (data.unreadForMe !== null && data.unreadForMe <= newest) markRead(newest)
	})
</script>

<Head title="Conversation" description="A conversation with a user." noindex />

<header class="flex flex-col gap-1">
	<a class="nv-dim underline" href="/admin/messages">← messages</a>
	<h1 class="text-2xl font-bold">{message.title}</h1>
	<p class="nv-dim">
		to <a class="underline" href="/admin?user={message.user_id}">{message.user}</a> · by {message.admin ??
			"unknown"} · {fmt.dateTime(message.created_at)} · {message.read_at
			? `read ${fmt.dateTime(message.read_at)}`
			: "unread"}
	</p>
</header>

{#snippet card(who: string, role: string, at: string, body: string, fromTeam: boolean)}
	<article
		class="flex flex-col gap-1 rounded-md border bg-(--tn-bg-float) px-4 py-3 {fromTeam
			? 'border-(--tn-bg-hl)'
			: 'border-(--tn-blue)'}"
	>
		<div class="flex flex-wrap items-baseline gap-x-3 text-sm">
			<b>{who}</b>
			<span class="nv-dim">{role}</span>
			<span class="nv-dim ml-auto">{fmt.dateTime(at)}</span>
		</div>
		<p class="break-words whitespace-pre-wrap">{body}</p>
	</article>
{/snippet}

<div class="flex flex-col gap-3">
	{@render card(message.admin ?? "unknown", "team", message.created_at, message.body, true)}
	{#if message.microcredits > 0}
		<p class="px-4 text-sm text-success-400">+{fmt.credits(message.microcredits)} sent with it</p>
	{/if}
	{#each message.replies as reply (reply.id)}
		{@render card(
			reply.author ?? "deleted account",
			reply.from_team ? "team" : "user",
			reply.created_at,
			reply.body,
			reply.from_team
		)}
	{/each}
</div>

{#if message.conversation}
	<form
		method="POST"
		action="?/answer"
		class="nv-float flex flex-col gap-3"
		use:enhance={() => {
			sending = true
			return async ({ update }) => {
				await update()
				sending = false
			}
		}}
	>
		<span class="nv-title">reply</span>
		<textarea
			class="input min-h-[6rem] w-full resize-y"
			name="body"
			aria-label="reply"
			required
			maxlength={data.maxReply}
			placeholder="The user sees it as a new message from the VOLCREN team."
			value={form && "body" in form ? form.body : ""}
			onkeydown={(e) => {
				if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) e.currentTarget.form?.requestSubmit()
			}}></textarea>
		<div class="flex flex-wrap items-center gap-4">
			<button type="submit" class="btn" disabled={sending}>{sending ? "sending…" : "send"}</button>
			{#if form?.message}<small class="text-error-400">{form.message}</small>{/if}
		</div>
	</form>

	<form method="POST" action="?/close" class="flex flex-wrap items-center gap-4" use:enhance>
		<input type="hidden" name="closed" value={message.closed_at ? "false" : "true"} />
		<button type="submit" class="btn">{message.closed_at ? "reopen" : "close"}</button>
		<small class="nv-dim">
			{message.closed_at
				? `Closed ${fmt.dateTime(message.closed_at)}: the user can't reply.`
				: "The user can reply until you close it."}
		</small>
	</form>
{:else}
	<p class="nv-dim">This message was sent without Conversation, so the user can't reply.</p>
{/if}
