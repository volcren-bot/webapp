<script lang="ts">
	import { fmt } from "#lib/format.svelte.js"
	import Head from "#lib/components/Head.svelte"
	import UUID from "#lib/components/UUID.svelte"
	import { page } from "$app/state"
	import {
		conversationPath,
		KIND_COLORS,
		KIND_LABELS,
		KIND_PATHS,
		reportSubject,
		STATUS_COLORS,
		STATUS_LABELS
	} from "#lib/feedback"

	const { data, children } = $props()
	const report = $derived(data.report)
	const subject = $derived(reportSubject(report))
	const tabs = $derived([
		{ href: `/reports/${report.id}`, label: "overview" },
		{ href: conversationPath(report.id), label: "conversation" }
	])
</script>

<Head title="{KIND_LABELS[report.kind]}: {subject}" description="A bug report or feature request." noindex />

<section class="mx-auto my-8 flex w-full max-w-5xl flex-col gap-6">
	<header class="flex flex-col gap-1">
		<a href={KIND_PATHS[report.kind]} class="nv-dim self-start">← {KIND_LABELS[report.kind]}s</a>
		<h1 class="text-2xl font-bold">
			<span style="color: {KIND_COLORS[report.kind]}">{KIND_LABELS[report.kind]}:</span>
			{#if report.target === "script" && report.script_url}<a href="/scripts/{report.script_url}">{subject}</a
				>{:else}{subject}{/if}
			{#if report.revision}<span class="nv-dim text-base font-normal">revision #{report.revision}</span>{/if}
		</h1>
		<div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
			{#if report.target !== "script" && report.script_title}
				<span class="nv-dim"
					>sent from a run of {#if report.script_url}<a href="/scripts/{report.script_url}"
							>{report.script_title}</a
						>{:else}{report.script_title}{/if}</span
				>
			{/if}
			<span>Created by <b>{report.username}</b></span>
			<span class="nv-dim">{fmt.dateTime(report.created_at)}</span>
			{#if report.assignee}<span class="nv-dim"
					>assigned to <b class="text-(--tn-fg)">{report.assignee}</b></span
				>{/if}
			<UUID uuid={report.id} />
		</div>
		<span class="text-sm"
			><span style="color: {STATUS_COLORS[report.status]}">{STATUS_LABELS[report.status]}</span
			>{#if report.status_by}<span class="ml-1">by <b>{report.status_by}</b></span>{/if}</span
		>
	</header>

	<nav class="nv-bufferline nv-tabs" aria-label="Report">
		{#each tabs as tab (tab.href)}
			{@const active = page.url.pathname === tab.href}
			<a href={tab.href} class="nv-tab" class:active aria-current={active ? "page" : undefined}>{tab.label}</a
			>
		{/each}
	</nav>

	{@render children()}
</section>
