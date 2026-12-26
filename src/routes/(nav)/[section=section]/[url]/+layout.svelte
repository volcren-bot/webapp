<script lang="ts">
	import { page } from "$app/state"
	import ScriptBadges from "#lib/components/ScriptBadges.svelte"
	import EyeOff from "@lucide/svelte/icons/eye-off"
	import { CATEGORY_ICONS, STAGE_COLORS } from "#lib/scripts"
	import { SCRIPT_TABS } from "#lib/routes"

	const { data, children } = $props()
	const script = $derived(data.script)
	const base = $derived(`/${page.params.section}/${page.params.url}`)
	const tabs = $derived([
		{ href: base, label: "overview" },
		...(data.canEdit ? SCRIPT_TABS : (["code"] as const)).map((tab) => ({
			href: `${base}/${tab}`,
			label: tab
		}))
	])
</script>

<section class="mx-auto my-8 flex w-full max-w-5xl flex-col gap-6">
	<header class="flex flex-col">
		<a href="/{page.params.section}" class="nv-dim self-start">← {page.params.section}</a>
		<h1 class="text-2xl font-bold">{script.title}</h1>
		<p class="nv-dim">{script.description}</p>
		<div class="mt-3 flex flex-wrap items-center gap-2 text-sm">
			<ScriptBadges
				community={script.community}
				granted={script.granted}
				authorBanned={script.authorBanned}
				queueable={script.queueable}
			/>
			<span class="nv-pill" style="color: {STAGE_COLORS[script.stage]}">{script.stage}</span>
			{#each script.categories as category (category)}
				{@const Icon = CATEGORY_ICONS[category]}
				<span class="nv-pill flex items-center gap-1 text-(--tn-purple)">
					<Icon class="size-4 shrink-0" />
					{category}
				</span>
			{/each}
			{#if !script.community && !script.published}
				<span class="nv-pill nv-dim flex items-center gap-1"><EyeOff class="size-4 shrink-0" /> hidden</span>
			{/if}
		</div>
	</header>

	{#if data.canReadCode}
		<nav class="nv-bufferline nv-tabs" aria-label="Script">
			{#each tabs as tab (tab.href)}
				{@const active = page.url.pathname === tab.href}
				<a href={tab.href} class="nv-tab" class:active aria-current={active ? "page" : undefined}
					>{tab.label}</a
				>
			{/each}
		</nav>
	{/if}

	{@render children()}
</section>
