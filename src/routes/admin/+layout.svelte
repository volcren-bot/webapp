<script lang="ts">
	import { page } from "$app/state"

	const { data, children } = $props()

	const tabs = $derived([
		{ href: "/admin", label: "overview" },
		{ href: "/admin/payments", label: "payments" },
		{ href: "/admin/referrals", label: "referrals" },
		{ href: "/admin/ratings", label: "ratings" },
		{ href: "/admin/adjustments", label: "adjustments" },
		{
			href: "/admin/messages",
			label: page.data.unreadReplies ? `messages (${page.data.unreadReplies})` : "messages"
		},
		{ href: "/admin/applications", label: data.pending ? `applications (${data.pending})` : "applications" },
		{ href: "/admin/documents", label: "documents" }
	])
</script>

<section class="mx-auto my-8 flex w-full max-w-4xl flex-col gap-6">
	<nav class="nv-bufferline nv-tabs flex-wrap" aria-label="Admin">
		{#each tabs as tab (tab.href)}
			{@const active = page.url.pathname === tab.href}
			<a href={tab.href} class="nv-tab" class:active aria-current={active ? "page" : undefined}>{tab.label}</a
			>
		{/each}
	</nav>

	{@render children()}
</section>
