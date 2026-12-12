<script lang="ts">
	import { deserialize } from "$app/forms"
	import { invalidate } from "$app/navigation"
	import { fmt } from "#lib/format.svelte.js"
	import Head from "#lib/components/Head.svelte"

	const { data } = $props()

	const unread = $derived(new Set(data.messages.filter((m) => !m.read_at).map((m) => m.id)))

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
		if (newest && unread.size) markRead(newest.id)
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
		<article class="nv-float flex flex-col gap-2" class:border-(--tn-yellow)={isNew}>
			<span class="nv-title">{isNew ? "new" : "message"}</span>
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<h2 class="text-lg font-bold">{message.title}</h2>
				<small class="nv-dim">{fmt.dateTime(message.created_at)}</small>
			</div>
			<p class="whitespace-pre-wrap">{message.body}</p>
			{#if message.microcredits > 0}
				<p class="font-bold text-success-400">+{fmt.credits(message.microcredits)} added to your balance</p>
			{/if}
		</article>
	{:else}
		<p class="nv-dim">No messages yet.</p>
	{/each}
</section>
