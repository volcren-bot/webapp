<script lang="ts">
	import { enhance } from "$app/forms"
	import { page } from "$app/state"
	import Head from "#lib/components/Head.svelte"
	import ScriptWizard from "#lib/components/ScriptWizard.svelte"
	import Eye from "@lucide/svelte/icons/eye"
	import EyeOff from "@lucide/svelte/icons/eye-off"

	const { data, form: result } = $props()
	const script = $derived(data.script)
</script>

<Head title="{script.title}: settings" description="Settings of {script.title}" noindex />

{#if script.community}
	<div class="nv-float">
		<span class="nv-title">visibility</span>
		<p class="nv-dim">
			A community script is visible to you, testers and moderators, and to anyone you give a share code. Its
			stage is only a label.
		</p>
	</div>
{:else}
	<form
		method="POST"
		action="?/publish"
		class="nv-float flex flex-wrap items-center justify-between gap-3"
		use:enhance={() =>
			async ({ update }) =>
				update({ reset: false })}
	>
		<span class="nv-title">visibility</span>
		<p class="flex items-center gap-2">
			{#if script.published}<Eye class="size-4 shrink-0" /> Public{:else}<EyeOff class="size-4 shrink-0" /> Hidden{/if}
			<span class="nv-dim">
				{script.published
					? "Everyone allowed by its stage can see it."
					: "Only you and moderators can see it."}
			</span>
		</p>
		<input type="hidden" name="published" value={String(!script.published)} />
		<button type="submit" class="btn">{script.published ? "hide" : "publish"}</button>
		{#if page.form?.message && !page.form?.form && !page.form.message.includes("delete")}
			<small
				class="w-full {result?.message?.includes("can't") || result?.message?.includes('Could not')
					? 'text-error-400'
					: 'text-success-400'}">{result?.message}</small
			>
		{/if}
	</form>
{/if}

{#key script.id}
	<ScriptWizard
		data={data.form}
		action="?/update"
		boxed
		label="Edit script"
		heading="VOLCREN script editor"
		confirm="Save these changes?"
		progress="Saving changes..."
		minStage={script.stage}
		community={script.community}
		authorShare={data.authorShare}
	/>
{/key}

{#if data.canDelete}
	<form
		method="POST"
		action="?/delete"
		class="nv-float nv-danger flex flex-wrap items-center gap-3"
		use:enhance={({ cancel }) => {
			if (!confirm(`Permanently delete ${page.params.url} and all of its data?`)) cancel()
			return async ({ update }) => update({ reset: false })
		}}
	>
		<span class="nv-title">delete</span>
		<p class="nv-dim w-full">
			Permanently removes the script, every revision file, its share codes and its stats. This can't be
			undone. The author can't do this themselves. Type
			<b>{page.params.url}</b> to confirm.
		</p>
		<input name="confirm" class="input" autocomplete="off" placeholder={page.params.url} />
		<button type="submit" class="btn btn-danger">delete script</button>
		{#if page.form?.message && !page.form?.form && page.form.message.includes("delete")}
			<small class="w-full text-error-400">{page.form.message}</small>
		{/if}
	</form>
{/if}
