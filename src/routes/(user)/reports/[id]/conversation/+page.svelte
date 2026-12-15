<script lang="ts">
	import { enhance } from "$app/forms"
	import { invalidate } from "$app/navigation"
	import { fmt } from "#lib/format.svelte.js"
	import { STATUS_COLORS, STATUS_LABELS } from "#lib/feedback"
	import { markReportRead } from "../read"

	const REFRESH_MS = 10_000

	const { data, form } = $props()
	const report = $derived(data.report)
	const newest = $derived(data.messages.at(-1)?.id ?? 0)
	let sending = $state(false)

	const writer = (message: { author_id: string | null; by_script_author: boolean }) => {
		if (!message.author_id) return ""
		if (message.author_id === report.user_id) return "reporter"
		return message.by_script_author ? "script author" : "team"
	}

	$effect(() => {
		if (data.unreadMessage !== null && data.unreadMessage <= newest) markReportRead(report.id, newest)
	})

	$effect(() => {
		const timer = setInterval(() => {
			if (document.visibilityState === "visible") invalidate("app:conversation")
		}, REFRESH_MS)
		return () => clearInterval(timer)
	})
</script>

{#snippet card(username: string | null, role: string, at: string, body: string, own: boolean)}
	<article
		class="flex flex-col gap-1 rounded-md border bg-(--tn-bg-float) px-4 py-3 {own
			? 'border-(--tn-blue)'
			: 'border-(--tn-bg-hl)'}"
	>
		<div class="flex flex-wrap items-baseline gap-x-3 text-sm">
			<b>{username ?? "deleted account"}</b>
			<span class="nv-dim">{role}</span>
			<span class="nv-dim ml-auto">{fmt.dateTime(at)}</span>
		</div>
		<p class="break-words whitespace-pre-wrap">{body}</p>
	</article>
{/snippet}

<div class="flex flex-col gap-3">
	{@render card(
		report.username,
		"reporter",
		report.created_at,
		report.description || "No description.",
		report.user_id === data.user
	)}
	{#each data.messages as message (message.id)}
		{#if message.status}
			<p class="px-4 text-sm">
				<span class="nv-dim">{message.username ?? "VOLCREN"} changed the status to</span>
				<span style="color: {STATUS_COLORS[message.status]}">{STATUS_LABELS[message.status]}</span>
				<span class="nv-dim">· {fmt.dateTime(message.created_at)}</span>
			</p>
		{:else}
			{@render card(
				message.username,
				writer(message),
				message.created_at,
				message.body,
				message.author_id === data.user
			)}
		{/if}
	{/each}
</div>

<form
	method="POST"
	action="?/send"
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
		aria-label="message"
		required
		maxlength={data.maxMessage}
		placeholder="Everyone following this report is notified."
		onkeydown={(e) => {
			if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) e.currentTarget.form?.requestSubmit()
		}}></textarea>
	<div class="flex flex-wrap items-center gap-4">
		<button type="submit" class="btn" disabled={sending}>{sending ? "sending…" : "send"}</button>
		{#if form?.message}<small class="text-error-400">{form.message}</small>{/if}
	</div>
</form>
