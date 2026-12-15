import { conversationPath } from "#lib/feedback"
import { deserialize } from "$app/forms"
import { invalidate } from "$app/navigation"

export async function markReportRead(id: string, upTo: number) {
	const body = new FormData()
	body.set("up_to", String(upTo))
	const response = await fetch(`${conversationPath(id)}?/read`, {
		method: "POST",
		body,
		headers: { "x-sveltekit-action": "true" }
	})
	if (deserialize(await response.text()).type === "success") await invalidate("app:messages")
}
