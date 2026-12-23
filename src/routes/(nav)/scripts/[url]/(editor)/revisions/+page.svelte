<script lang="ts">
	import { fmt } from "#lib/format.svelte.js"
	import { enhance } from "$app/forms"
	import { page } from "$app/state"
	import Head from "#lib/components/Head.svelte"
	import RevisionUpload from "./RevisionUpload.svelte"
	import type { RevisionProblem } from "#lib/revisions"
	import Copy from "@lucide/svelte/icons/copy"
	import Check from "@lucide/svelte/icons/check"
	import { clipboard } from "#lib/clipboard.svelte.js"
	import { withParam } from "#lib/utils"

	const { data, form: result } = $props()
	const script = $derived(data.script)
	const clip = clipboard()
	let checking = $state(false)
	const statusColor = {
		live: "var(--tn-green)",
		published: "var(--tn-comment)",
		pending: "var(--tn-yellow)",
		discarded: "var(--tn-comment)"
	}

	const pageHref = (n: number) => withParam(page.url, "page", n > 1 ? String(n) : null)

	const deployCommand = $derived(
		`curl --fail-with-body -sS \\
  -H "Authorization: Bearer $VOLCREN_TOKEN" \\
  -H "Origin: ${page.url.origin}" \\
  -F files=@main.luau -F files=@lib.luau -F entry=main.luau \\
  --form-string "changelog=What changed" \\
  ${page.url.origin}/api/scripts/${script.id}/revisions`
	)
</script>

{#snippet problemList(problems: RevisionProblem[])}
	<details>
		<summary class="text-error-400">{problems.length} problem{problems.length === 1 ? "" : "s"}</summary>
		<ul class="flex flex-col gap-1">
			{#each problems as p, i (i)}
				<li>
					<code class="nv-dim">{p.file}:{p.line}:{p.column}</code>
					<pre class="whitespace-pre-wrap">{p.message}</pre>
				</li>
			{/each}
		</ul>
	</details>
{/snippet}

<Head title="{script.title}: revisions" description="Revisions of {script.title}" noindex />

<div class="nv-float flex flex-col gap-3">
	<span class="nv-title">revisions</span>
	{#if script.broken}
		<p class="text-error-400">
			Hidden from users: the live revision runs on an injector that is no longer supported. Only you and
			moderators can see this script, and nobody can run it until a new revision is live.
		</p>
	{/if}
	<p class="nv-dim">Uploading creates a new revision and makes it live once every file is stored.</p>
	{#if data.usage}
		<p class="nv-dim">
			Storage: {fmt.megabytes(data.usage.bytes)} of {fmt.megabytes(data.usage.maxBytes)} MB used by all your revisions,
			old ones included. Scripts: {fmt.number(data.usage.scripts)} of
			{fmt.number(data.usage.maxScripts)}.
		</p>
	{/if}
	{#if data.termsAccepted}
		<RevisionUpload id={script.id} maxFiles={data.maxFiles} />
	{:else}
		<p class="text-(--tn-orange)">
			Accept the current <a href="/account/terms?next={encodeURIComponent(page.url.pathname)}"
				>creator terms</a
			> to upload revisions.
		</p>
	{/if}

	{#if data.versions.length}
		<ul class="mt-1 flex flex-col gap-1 border-t border-(--tn-bg-hl) pt-3 text-sm">
			{#each data.versions as version (version.revision)}
				{@const current = version.status === "live" && version.revision === script.revision}
				{@const label = current ? "live" : version.status === "live" ? "published" : version.status}
				{@const problems = (Array.isArray(version.problems)
					? version.problems
					: []) as unknown as RevisionProblem[]}
				<li class="flex flex-wrap items-baseline gap-x-3">
					<span class="font-bold">#{version.revision}</span>
					<span style="color: {statusColor[label]}">{label}</span>
					<span class="nv-dim">{version.files.length} file{version.files.length === 1 ? "" : "s"}</span>
					<span class="nv-dim">{version.files.join(", ")}</span>
					{#if version.downloadable}
						<a href="/api/scripts/{script.id}/revisions/{version.revision}/files" data-sveltekit-reload
							>download</a
						>
					{/if}
					<span class="nv-dim ml-auto">{fmt.dateTime(version.created_at)}</span>
					{#if version.changelog}
						<p class="nv-dim w-full whitespace-pre-wrap">{version.changelog}</p>
					{/if}
					{#if current || version.status === "pending"}
						<div class="w-full">
							{#if version.injector}
								<span class="nv-dim"
									>pinned to {version.injector}{script.broken ? " (retired)" : ""}{version.auto_forward ===
									false
										? ", stays pinned"
										: ""}</span
								>
								{#if version.checked_injector === version.injector && problems.length}
									{@render problemList(problems)}
								{/if}
							{:else}
								<span class="nv-dim"
									>not pinned{version.status === "pending" ? " until it goes live" : ""}</span
								>
							{/if}
						</div>
						{#if data.latest}
							<div class="w-full">
								<span class="nv-dim">latest release {data.latest}:</span>
								{#if version.checked_injector !== data.latest}
									<span class="nv-dim">not checked yet</span>
								{:else if problems.length}
									{@render problemList(problems)}
								{:else}
									<span class="text-success-400">passes</span>
								{/if}
							</div>
							{#if current && version.injector !== data.latest}
								<form
									method="POST"
									action="?/checkLatest"
									class="flex w-full flex-wrap items-center gap-2"
									use:enhance={() => {
										checking = true
										return async ({ update }) => {
											await update({ reset: false })
											checking = false
										}
									}}
								>
									<input type="hidden" name="revision" value={version.revision} />
									<button type="submit" class="btn" disabled={checking}
										>{checking ? "checking..." : "check and update"}</button
									>
									<small class="nv-dim"
										>Runs the upload checks against release {data.latest} and moves the pin there if they pass{version.auto_forward ===
										false
											? ", even though it stays pinned otherwise"
											: ""}.</small
									>
									{#if result?.checkMessage}
										<small class="w-full text-success-400">{result.checkMessage}</small>
									{:else if result?.checkError}
										<small class="w-full text-error-400">{result.checkError}</small>
									{/if}
								</form>
							{/if}
						{/if}
					{/if}
				</li>
			{/each}
		</ul>
		{#if data.pages > 1}
			<nav class="flex items-center justify-between text-sm" aria-label="Revision pages">
				{#if data.page > 1}
					<a href={pageHref(data.page - 1)} data-sveltekit-noscroll data-sveltekit-keepfocus>← newer</a>
				{:else}<span></span>{/if}
				<span class="nv-dim">page {data.page} of {data.pages}</span>
				{#if data.page < data.pages}
					<a href={pageHref(data.page + 1)} data-sveltekit-noscroll data-sveltekit-keepfocus>older →</a>
				{:else}<span></span>{/if}
			</nav>
		{/if}
	{/if}
</div>

<div class="nv-float flex flex-col gap-3">
	<span class="nv-title">deploy tokens</span>
	<p class="nv-dim">
		Let CI (e.g. a GitHub Actions secret) upload revisions of this script without logging in. A token only
		works for this script and is shown once.
	</p>

	{#if result?.token}
		{@const token = result.token}
		<div class="flex flex-col gap-1">
			<p class="text-success-400">
				Token <b>{result.tokenName}</b> created. Copy it now, it won't be shown again:
			</p>
			<div class="flex flex-wrap items-center gap-2">
				<code class="break-all select-all">{token}</code>
				<button type="button" class="btn" onclick={() => clip.copy(token)}>
					{#if clip.copied === token}
						<Check class="size-4 shrink-0" /> copied
					{:else}
						<Copy class="size-4 shrink-0" /> copy
					{/if}
				</button>
			</div>
		</div>
	{/if}

	<form method="POST" action="?/createToken" class="flex flex-wrap items-center gap-2" use:enhance>
		<input
			name="name"
			class="input"
			placeholder="github actions"
			maxlength="64"
			required
			autocomplete="off"
		/>
		<button type="submit" class="btn">create token</button>
	</form>
	{#if result?.tokenError}<small class="text-error-400">{result.tokenError}</small>{/if}
	{#if result?.tokenMessage}<small class="text-success-400">{result.tokenMessage}</small>{/if}

	{#if data.tokens.length}
		<ul class="flex flex-col gap-1 text-sm">
			{#each data.tokens as token (token.id)}
				<li class="flex flex-wrap items-center gap-x-3">
					<span class="font-bold">{token.name}</span>
					<span class="nv-dim">created {fmt.date(token.created_at)}</span>
					<span class="nv-dim">
						{token.last_used_at ? `last used ${fmt.dateTime(token.last_used_at)}` : "never used"}
					</span>
					<form
						method="POST"
						action="?/revokeToken"
						class="ml-auto"
						use:enhance={({ cancel }) => {
							if (!confirm(`Revoke ${token.name}? Anything using it stops working.`)) cancel()
						}}
					>
						<input type="hidden" name="id" value={token.id} />
						<button type="submit" class="btn btn-danger">revoke</button>
					</form>
				</li>
			{/each}
		</ul>
	{/if}

	<p class="nv-dim">Upload a revision with it (one <code>-F</code> per file):</p>
	<pre class="overflow-x-auto rounded-md bg-(--tn-bg-dark) px-3 py-2 text-sm"><code>{deployCommand}</code
		></pre>
</div>
