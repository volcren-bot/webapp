<script lang="ts">
	import { INVOLVEMENT_LABELS, INVOLVEMENTS, type Involvement } from "#lib/feedback"
	import { roleAtLeast } from "#lib/scripts"
	import { page } from "$app/state"

	const { selected }: { selected: Involvement } = $props()
</script>

{#if roleAtLeast(page.data.profile?.role, "tester")}
	<label class="label min-w-0 grow basis-40">
		<span class="label-text">show</span>
		<select class="input w-full" name="involves">
			{#each INVOLVEMENTS as option (option)}
				<option value={option} selected={option === selected}>{INVOLVEMENT_LABELS[option]}</option>
			{/each}
		</select>
	</label>
{/if}
