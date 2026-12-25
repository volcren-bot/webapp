<script lang="ts">
	import { page } from "$app/state"
	import { fmt } from "#lib/format.svelte.js"
	import { enhance } from "$app/forms"
	import Head from "#lib/components/Head.svelte"
	import UUID from "#lib/components/UUID.svelte"
	import Price from "#lib/components/Price.svelte"
	import User from "@lucide/svelte/icons/user"
	import Clock from "@lucide/svelte/icons/clock"
	import FileCode from "@lucide/svelte/icons/file-code"
	import Hash from "@lucide/svelte/icons/hash"
	import Coins from "@lucide/svelte/icons/coins"
	import { metaDescription } from "#lib/utils"

	const { data, form: result } = $props()
	const script = $derived(data.script)
</script>

<Head title={script.title} description={metaDescription(script.description)} noindex={!script.published} />

{#if script.community}
	<aside class="nv-float flex flex-col gap-1 border-(--tn-orange)">
		<span class="nv-title text-(--tn-orange)">community script</span>
		<p>
			Written by a community member, not by the Volcren team, and not reviewed by staff. It runs inside your
			game client: only run scripts from people you trust. The loader asks you to confirm before it runs one.
		</p>
	</aside>
{/if}

{#if script.granted}
	<form
		method="POST"
		action="?/revokeGrant"
		class="flex flex-wrap items-center gap-3"
		use:enhance={({ cancel }) => {
			if (!confirm("Remove this script from your account? You'll need a new share code to get it back."))
				cancel()
		}}
	>
		<span class="nv-dim">This script was shared with you.</span>
		<input type="hidden" name="user" value={data.user} />
		<button type="submit" class="btn btn-danger">remove from my account</button>
		{#if result?.grantError}<small class="text-error-400">{result.grantError}</small>{/if}
	</form>
{/if}

<div class="flex flex-col gap-6 md:flex-row">
	<aside class="nv-float w-full shrink-0 md:w-64">
		<span class="nv-title">info</span>
		<dl class="flex flex-col gap-3 text-sm">
			<div>
				<dt class="nv-dim flex items-center gap-1"><Hash class="size-4 shrink-0" /> id</dt>
				<dd><UUID uuid={script.id} /></dd>
			</div>
			<div>
				<dt class="nv-dim flex items-center gap-1"><Coins class="size-4 shrink-0" /> price</dt>
				<dd
					class="flex items-center gap-1 {script.type === 'premium'
						? 'text-(--tn-yellow)'
						: 'text-(--tn-green)'}"
				>
					<Price price={script.price} />
				</dd>
				{#if data.extraSessionFee > 0}
					<dd class="my-2 text-xs">
						<a href="/information/faq/what-does-running-several-scripts-at-once-cost"
							>{fmt.credits(data.extraSessionFee)}/MONTH per extra session</a
						>
					</dd>
				{/if}
			</div>
			<div>
				<dt class="nv-dim flex items-center gap-1"><User class="size-4 shrink-0" /> author</dt>
				<dd>
					<a href="/{page.params.section}?author={script.authorId}{script.community ? '&community=1' : ''}"
						>{script.author}</a
					>
				</dd>
			</div>
			<div>
				<dt class="nv-dim flex items-center gap-1"><FileCode class="size-4 shrink-0" /> revision</dt>
				<dd>{script.revision ? `#${script.revision}` : "none yet"}</dd>
			</div>
			<div>
				<dt class="nv-dim flex items-center gap-1"><Clock class="size-4 shrink-0" /> updated</dt>
				<dd>{fmt.date(script.updatedAt)}</dd>
			</div>
		</dl>
		<a class="mt-4 block text-sm" href="/reports/features/new?script={script.id}">request a feature</a>
	</aside>

	<div class="nv-float min-h-96 min-w-0 grow">
		<span class="nv-title">about</span>
		<p class="whitespace-pre-wrap">{script.content}</p>
	</div>
</div>

{#if script.changelog}
	<div class="nv-float">
		<span class="nv-title">what's new in #{script.revision}</span>
		<p class="whitespace-pre-wrap">{script.changelog}</p>
	</div>
{/if}
