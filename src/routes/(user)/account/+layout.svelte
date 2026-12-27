<script lang="ts">
	import { page } from "$app/state"
	import UUID from "#lib/components/UUID.svelte"

	const { data, children } = $props()
	const profile = $derived(data.profile!)

	const tabs = $derived([
		{ href: "/account", label: "overview" },
		{ href: "/account/invoices", label: "invoices" },
		...(profile.role === "contributor" ? [{ href: "/account/scripter", label: "scripter" }] : []),
		...(profile.role !== "user" && !profile.banned_at
			? [{ href: "/account/webhooks", label: "webhooks" }]
			: []),
		{ href: "/account/terms", label: "terms" }
	])
</script>

<section class="mx-auto my-8 flex w-full max-w-3xl flex-col gap-6">
	<header class="flex flex-col items-start gap-2">
		<h1 class="text-2xl font-bold">Account: {profile.username || "No username"}</h1>
		<UUID uuid={profile.id}></UUID>
		<p class="nv-dim">
			Role: <b class="text-(--tn-fg)">{profile.role}</b>{#if profile.role === "contributor"}
				· you have community scripts{/if}
		</p>
	</header>

	<nav class="nv-bufferline nv-tabs" aria-label="Account">
		{#each tabs as tab (tab.href)}
			{@const active =
				page.url.pathname === tab.href ||
				(tab.href !== "/account" && page.url.pathname.startsWith(`${tab.href}/`))}
			<a href={tab.href} class="nv-tab" class:active aria-current={active ? "page" : undefined}>{tab.label}</a
			>
		{/each}
	</nav>

	{@render children()}
</section>
