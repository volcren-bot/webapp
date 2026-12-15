<script lang="ts">
	import CopyButton from "#lib/components/CopyButton.svelte"
	import JsonTree from "#lib/components/JsonTree.svelte"
	import LogPanel from "./LogPanel.svelte"
	import { markReportRead } from "./read"
	import { enhance, type SubmitFunction } from "$app/forms"
	import type { parseLog } from "#lib/log"
	import {
		agentPrompt,
		KIND_COLORS,
		KIND_LABELS,
		REPORT_KINDS,
		REPORT_STATUSES,
		REPORT_TARGETS,
		STATUS_COLORS,
		STATUS_LABELS,
		TARGET_LABELS
	} from "#lib/feedback"

	const { data, form } = $props()
	const report = $derived(data.report)
	const failed = $derived(
		form?.message &&
			!form.message.endsWith("saved.") &&
			!form.message.endsWith("assigned.") &&
			!form.message.endsWith("removed.") &&
			!form.message.endsWith("moved.")
	)
	let status = $derived(report.status)
	let kind = $derived(report.kind)
	let target = $derived(report.target)
	let saving = $state(false)
	const save: SubmitFunction = () => {
		saving = true
		return async ({ result, update }) => {
			await update({ reset: false })
			if (result.type !== "success") {
				status = report.status
				kind = report.kind
				target = report.target
			}
			saving = false
		}
	}
	$effect(() => {
		if (report.unread_message === 0) markReportRead(report.id, 0)
	})

	type Log = ReturnType<typeof parseLog> | null
	const lastLines = (log: Log, wanted: number) => {
		const entries = log?.entries ?? []
		const count = Math.max(0, Math.floor(wanted || 0))
		return entries.slice(Math.max(0, entries.length - count)).map((entry) => entry.stamp + entry.text)
	}

	let promptLines = $state(20)
	let promptAgentLines = $state(20)
	const prompt = $derived(
		agentPrompt(
			{ ...report, ...data.attachments },
			lastLines(data.log, promptLines),
			lastLines(data.agentLog, promptAgentLines)
		)
	)
</script>

{#snippet json(title: string, value: unknown)}
	<div class="nv-float flex flex-col gap-2">
		<div class="flex items-center justify-between gap-4">
			<span class="nv-title">{title}</span>
			{#if value}<CopyButton text={JSON.stringify(value, null, 2)} />{/if}
		</div>
		{#if value}
			<div class="max-h-[30rem] overflow-auto rounded-md bg-(--tn-bg-dark) px-3 py-2 font-mono text-sm">
				<JsonTree {value} />
			</div>
		{:else}
			<p class="nv-dim">None.</p>
		{/if}
	</div>
{/snippet}

<div class="nv-float flex flex-col gap-2">
	<span class="nv-title">description</span>
	<p class="whitespace-pre-wrap">{report.description || "No description."}</p>
</div>

{#if data.canManage || data.canMove || data.canDelete}
	<div class="nv-float @container flex flex-wrap items-end gap-4">
		<span class="nv-title">manage</span>
		{#if data.canManage}
			<form
				method="POST"
				action="?/status"
				class="w-full"
				onchange={(e) => e.currentTarget.requestSubmit()}
				use:enhance={save}
			>
				<fieldset class="label" disabled={saving}>
					<legend class="label-text">status</legend>
					<div class="flex flex-wrap gap-x-6 gap-y-2">
						{#each REPORT_STATUSES as option (option)}
							<label class="flex cursor-pointer items-center gap-2" style="color: {STATUS_COLORS[option]}">
								<input type="radio" name="status" value={option} bind:group={status} />
								{STATUS_LABELS[option]}
							</label>
						{/each}
					</div>
				</fieldset>
			</form>
		{/if}
		{#if data.canMove}
			<form
				method="POST"
				action="?/move"
				class="flex w-full flex-wrap gap-x-10 gap-y-4"
				onchange={(e) => e.currentTarget.requestSubmit()}
				use:enhance={save}
			>
				<fieldset class="label" disabled={saving}>
					<legend class="label-text">kind</legend>
					<div class="flex flex-wrap gap-x-6 gap-y-2">
						{#each REPORT_KINDS as option (option)}
							<label class="flex cursor-pointer items-center gap-2" style="color: {KIND_COLORS[option]}">
								<input type="radio" name="kind" value={option} bind:group={kind} />
								{KIND_LABELS[option]}
							</label>
						{/each}
					</div>
				</fieldset>
				<fieldset class="label" disabled={saving}>
					<legend class="label-text">about</legend>
					<div class="flex flex-wrap gap-x-6 gap-y-2">
						{#each REPORT_TARGETS as option (option)}
							{#if option !== "script" || report.script_id}
								<label class="flex cursor-pointer items-center gap-2">
									<input type="radio" name="target" value={option} bind:group={target} />
									{TARGET_LABELS[option]}
								</label>
							{/if}
						{/each}
					</div>
				</fieldset>
			</form>
		{/if}
		{#if data.canAssign}
			<form
				method="POST"
				action="?/assign"
				class="flex w-full flex-col gap-2 @2xl:w-auto @2xl:flex-row @2xl:items-end"
				use:enhance
			>
				<label class="label">
					<span class="label-text">assigned tester</span>
					<select class="input" name="user">
						<option value="" selected={!report.assigned_to}>nobody</option>
						{#each data.testers as tester (tester.id)}
							<option value={tester.id} selected={tester.id === report.assigned_to}
								>{tester.username} ({tester.role})</option
							>
						{/each}
					</select>
				</label>
				<button type="submit" class="btn">assign</button>
			</form>
		{/if}
		{#if data.canDelete}
			<form
				method="POST"
				action="?/delete"
				class="mx-auto @2xl:mr-0"
				use:enhance={({ cancel }) => {
					if (!confirm("Delete this report and its attachments?")) cancel()
				}}
			>
				<button type="submit" class="btn btn-danger">delete</button>
			</form>
		{/if}
		{#if form?.message}
			<small class="w-full {failed ? 'text-error-400' : 'text-success-400'}">{form.message}</small>
		{/if}
	</div>
{/if}

{@render json("diagnostics", data.attachments.diagnostics)}
{#if report.session_id}
	{@render json("settings", data.attachments.settings)}
{/if}
{@render json("game state", data.attachments.snapshot)}

<LogPanel title="log" log={data.log} />
<LogPanel title="agent log" log={data.agentLog} />

{#if report.kind === "bug"}
	<div class="nv-float flex flex-col gap-2">
		<div class="flex flex-wrap items-center gap-x-4 gap-y-2">
			<span class="nv-title">agent prompt</span>
			{#if data.log}
				<label class="flex items-center gap-2">
					<span>last</span>
					<input
						class="input w-24"
						type="number"
						min="0"
						max={data.log.entries.length}
						bind:value={promptLines}
					/>
					<span>log lines</span>
				</label>
			{/if}
			{#if data.agentLog}
				<label class="flex items-center gap-2">
					<span>last</span>
					<input
						class="input w-24"
						type="number"
						min="0"
						max={data.agentLog.entries.length}
						bind:value={promptAgentLines}
					/>
					<span>agent log lines</span>
				</label>
			{/if}
			<span class="ml-auto"><CopyButton text={prompt} /></span>
		</div>
		<textarea
			class="h-[20rem] resize-y rounded-md bg-(--tn-bg-dark) px-3 py-2 font-mono text-sm"
			readonly
			aria-label="agent prompt"
			value={prompt}></textarea>
	</div>
{/if}
