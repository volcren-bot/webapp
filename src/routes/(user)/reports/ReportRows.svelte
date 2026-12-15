<script lang="ts">
	import { fmt } from "#lib/format.svelte.js"
	import {
		KIND_COLORS,
		KIND_LABELS,
		reportPath,
		reportSubject,
		STATUS_COLORS,
		STATUS_LABELS,
		type ListedReport
	} from "#lib/feedback"

	const { reports, kinds = false }: { reports: ListedReport[]; kinds?: boolean } = $props()
</script>

<ul class="flex flex-col gap-2">
	{#each reports as report (report.id)}
		{@const attachments = [
			report.has_log && "log",
			report.has_agent_log && "agent log",
			report.has_snapshot && "snapshot",
			report.has_diagnostics && "diagnostics",
			report.has_settings && "settings"
		].filter(Boolean)}
		{@const unread = report.unread_message !== null}
		<li>
			<a
				href={reportPath(report)}
				class="flex flex-col gap-1 rounded-md border bg-(--tn-bg-float) px-4 py-3 text-sm text-(--tn-fg) hover:border-(--tn-blue) hover:no-underline {unread
					? 'border-(--tn-yellow)'
					: 'border-(--tn-bg-hl)'}"
			>
				<div class="flex flex-wrap items-baseline gap-x-3">
					{#if unread}
						<span class="font-bold text-(--tn-yellow)">{report.unread_message ? "new activity" : "new"}</span>
					{/if}
					{#if kinds}
						<span style="color: {KIND_COLORS[report.kind]}">{KIND_LABELS[report.kind]}</span>
					{/if}
					<span class="font-bold text-(--tn-blue)">{reportSubject(report)}</span>
					{#if report.target !== "script" && report.script_title}
						<span class="nv-dim">from {report.script_title}</span>
					{/if}
					{#if report.revision}<span class="nv-dim">#{report.revision}</span>{/if}
					<span style="color: {STATUS_COLORS[report.status]}">{STATUS_LABELS[report.status]}</span>
					<span class="nv-dim">by {report.username}</span>
					{#if report.assignee}<span class="nv-dim">→ {report.assignee}</span>{/if}
					<span class="nv-dim ml-auto">{fmt.dateTime(report.created_at)}</span>
				</div>
				<p class="truncate">
					{report.description || "No description."}
				</p>
				{#if attachments.length}
					<p class="nv-dim">{attachments.join(", ")}</p>
				{/if}
			</a>
		</li>
	{/each}
</ul>
