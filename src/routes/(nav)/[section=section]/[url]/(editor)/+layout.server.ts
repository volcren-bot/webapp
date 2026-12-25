import { error } from "@sveltejs/kit"

export const load = async ({ parent }) => {
	if (!(await parent()).canEdit) error(404, "Script not found")
}
