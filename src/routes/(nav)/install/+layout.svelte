<script lang="ts">
	import { page } from "$app/state"

	let { data, children } = $props()

	const tabs = [
		{ href: "/install/windows", label: "Windows" },
		{ href: "/install/linux", label: "Linux" }
	]
</script>

<section class="mx-auto my-8 flex w-full max-w-3xl flex-col gap-6">
	<header>
		<h1 class="text-2xl font-bold">Install</h1>
		<p class="nv-dim">The loader signs you in, lists your scripts and runs them on your game client.</p>
		<p class="nv-dim">
			Only the native c++ client is supported. None of the java based clients will work with VOLCREN.
		</p>
		<p class="nv-dim">
			{#if data.release}Latest version: <code>{data.release.version}</code>.{/if}
		</p>
	</header>

	<nav class="nv-bufferline nv-tabs" aria-label="Operating system">
		{#each tabs as tab (tab.href)}
			{@const active = page.url.pathname === tab.href}
			<a href={tab.href} class="nv-tab" class:active aria-current={active ? "page" : undefined}>{tab.label}</a
			>
		{/each}
	</nav>

	{#if data.release}
		{@render children()}
	{:else}
		<div class="nv-float flex flex-col gap-2">
			<span class="nv-title">no download</span>
			<p>
				There is no published release to download yet, or it can't be reached right now. Try again in a
				minute.
			</p>
		</div>
	{/if}

	<small class="nv-dim">
		Need help? Have a look at the <a href="/information/faq">FAQ</a> or the
		<a href="/tutorials">tutorials</a>.
	</small>
</section>
