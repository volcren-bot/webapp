import type { Database } from "#lib/types/supabase"

export const SECTIONS = ["scripts", "quests"] as const
export type Section = (typeof SECTIONS)[number]

export const isSection = (value: string): value is Section => SECTIONS.some((section) => section === value)

export const sectionOf = (categories: Database["scripts"]["Enums"]["category"][]): Section =>
	categories.includes("quests") ? "quests" : "scripts"

export const scriptPath = (url: string, categories: Database["scripts"]["Enums"]["category"][]) =>
	`/${sectionOf(categories)}/${url}`
