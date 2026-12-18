<script lang="ts">
	import { fmt } from "#lib/format.svelte.js"
	import Head from "#lib/components/Head.svelte"
	import { enhance } from "$app/forms"

	const { data, form } = $props()

	const values = $derived(form && "values" in form ? form.values : null)
</script>

<Head title="Messages" description="Send a user a message and bonus CREDIT." noindex />

<header>
	<h1 class="text-2xl font-bold">Send a message</h1>
	<p class="nv-dim">
		The user sees it in their inbox on the website and in the loader. Bonus CREDIT is added to their balance
		at once, as bonus, so authors aren't paid on what it buys.
	</p>
</header>

<form class="nv-float flex flex-col gap-3" method="POST" action="?/send" use:enhance>
	<span class="nv-title">message</span>

	{#if form?.message}
		<small class={form.ok ? "text-success-400" : "text-error-400"}>{form.message}</small>
	{/if}

	<label class="label">
		<span class="label-text">user UUID</span>
		<input class="input" name="user" required value={values?.user ?? ""} />
	</label>
	<label class="label">
		<span class="label-text">title</span>
		<input class="input" name="title" required maxlength="100" value={values?.title ?? ""} />
	</label>
	<label class="label">
		<span class="label-text">message</span>
		<textarea class="input min-h-40" name="body" required maxlength="4000">{values?.body ?? ""}</textarea>
	</label>
	<label class="label">
		<span class="label-text">bonus CREDIT <span class="nv-dim">optional, e.g. 5 or 2.50</span></span>
		<input class="input" name="credits" inputmode="decimal" value={values?.credits ?? ""} />
	</label>

	<label class="flex items-center gap-2">
		<input type="checkbox" name="conversation" checked={values?.conversation ?? false} />
		<span>conversation <span class="nv-dim">the user can reply until you close it</span></span>
	</label>

	<button type="submit" class="btn mt-1 self-start">send</button>
</form>

{#if data.messages.length}
	<section class="nv-float">
		<span class="nv-title">recent messages</span>
		<ul class="flex flex-col gap-2">
			{#each data.messages as row (row.id)}
				<li class="flex flex-col">
					<span>
						<span class="nv-dim">{fmt.dateTime(row.created_at)} ·</span>
						<a class="underline" href="/admin?user={row.user_id}">{row.user}</a>:
						{#if row.conversation}
							<a class="underline" href="/admin/messages/{row.id}">{row.title}</a>
						{:else}
							{row.title}
						{/if}
						{#if row.newReply}
							<span class="font-bold text-(--tn-yellow)">new reply</span>
						{/if}
						{#if row.microcredits > 0}
							<span class="text-success-400">+{fmt.credits(row.microcredits)}</span>
						{/if}
					</span>
					<small class="nv-dim"
						>by {row.admin ?? "unknown"} · {row.read_at
							? `read ${fmt.dateTime(row.read_at)}`
							: "unread"}{row.conversation
							? ` · ${row.replies} ${row.replies === 1 ? "reply" : "replies"}${row.closed_at ? " · closed" : ""}`
							: ""}</small
					>
				</li>
			{/each}
		</ul>
	</section>
{/if}
