<script lang="ts">
	import { deserialize, enhance } from "$app/forms"
	import { invalidate } from "$app/navigation"
	import { fmt } from "#lib/format.svelte.js"
	import Head from "#lib/components/Head.svelte"

	const { data, form } = $props()

	const unread = $derived(new Set(data.messages.filter((m) => !m.read_at).map((m) => m.id)))
	let sending = $state<number | null>(null)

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
		const newest = data.messages[0]
		if (newest && unread.size) markRead(newest.activity)
	})
</script>

<Head title="Messages" description="Messages from the VOLCREN team." noindex />

<section class="mx-auto my-8 flex w-full max-w-3xl flex-col gap-6">
	<header>
		<h1 class="text-2xl font-bold">Messages</h1>
		<p class="nv-dim">Messages from the VOLCREN team. The loader shows the same inbox.</p>
	</header>

	{#each data.messages as message (message.id)}
		{@const isNew = unread.has(message.id)}
		{@const failed = form && "to" in form && form.to === message.id ? form : null}
		<article class="nv-float flex flex-col gap-2" class:border-(--tn-yellow)={isNew}>
			<span class="nv-title">{isNew ? "new" : message.conversation ? "conversation" : "message"}</span>
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<h2 class="text-lg font-bold">{message.title}</h2>
				<small class="nv-dim">{fmt.dateTime(message.created_at)}</small>
			</div>
			<p class="break-words whitespace-pre-wrap">{message.body}</p>
			{#if message.microcredits > 0}
				<p class="font-bold text-success-400">+{fmt.credits(message.microcredits)} added to your balance</p>
			{/if}

			{#each message.replies as reply (reply.id)}
				<div
					class="flex flex-col gap-1 rounded-md border bg-(--tn-bg-float) px-4 py-3 {reply.from_team
						? 'border-(--tn-bg-hl)'
						: 'border-(--tn-blue)'}"
				>
					<div class="flex flex-wrap items-baseline gap-x-3 text-sm">
						<b>{reply.from_team ? "VOLCREN team" : "you"}</b>
						<span class="nv-dim ml-auto">{fmt.dateTime(reply.created_at)}</span>
					</div>
					<p class="break-words whitespace-pre-wrap">{reply.body}</p>
				</div>
			{/each}

			{#if message.conversation && message.closed_at}
				<small class="nv-dim">This conversation is closed.</small>
			{:else if message.conversation}
				<form
					method="POST"
					action="?/reply"
					class="flex flex-col gap-2"
					use:enhance={() => {
						sending = message.id
						return async ({ update }) => {
							await update()
							sending = null
						}
					}}
				>
					<input type="hidden" name="message" value={message.id} />
					<textarea
						class="input min-h-[5rem] w-full resize-y"
						name="body"
						aria-label="reply to {message.title}"
						required
						maxlength={data.maxReply}
						placeholder="Reply to the VOLCREN team"
						value={failed?.body ?? ""}
						onkeydown={(e) => {
							if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) e.currentTarget.form?.requestSubmit()
						}}></textarea>
					<div class="flex flex-wrap items-center gap-4">
						<button type="submit" class="btn" disabled={sending === message.id}>
							{sending === message.id ? "sending…" : "reply"}
						</button>
						{#if failed?.message}<small class="text-error-400">{failed.message}</small>{/if}
					</div>
				</form>
			{/if}
		</article>
	{:else}
		<p class="nv-dim">No messages yet.</p>
	{/each}
</section>
