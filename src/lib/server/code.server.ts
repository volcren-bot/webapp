import { structuredPatch } from "diff"

const MAX_SHOWN_BYTES = 512 * 1024
const DIFF_TIMEOUT_MS = 1000
const CONTEXT_LINES = 4
const HIDDEN_CHARACTERS = /[^\P{C}\t]/gu

export interface CodeRow {
	kind: "same" | "added" | "removed" | "gap"
	old: number | null
	new: number | null
	text: string
	hidden: boolean
}

export type CodeView = { rows: CodeRow[] } | { problem: "large" | "slow" }

const decode = (bytes: Uint8Array) => new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes)

const reveal = (text: string) =>
	text.replace(
		HIDDEN_CHARACTERS,
		(c) => `\u27e8U+${(c.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}\u27e9`
	)

function row(kind: CodeRow["kind"], line: string, old: number | null, current: number | null): CodeRow {
	const plain = line.endsWith("\r") ? line.slice(0, -1) : line
	const text = reveal(plain)
	return { kind, old, new: current, text, hidden: text !== plain }
}

export function fileView(bytes: Uint8Array): CodeView {
	if (bytes.length > MAX_SHOWN_BYTES) return { problem: "large" }
	const lines = decode(bytes).split("\n")
	if (lines.at(-1) === "") lines.pop()
	return { rows: lines.map((line, i) => row("same", line, i + 1, i + 1)) }
}

export function diffView(before: Uint8Array, after: Uint8Array): CodeView {
	if (before.length > MAX_SHOWN_BYTES || after.length > MAX_SHOWN_BYTES) return { problem: "large" }
	const patch = structuredPatch("", "", decode(before), decode(after), undefined, undefined, {
		context: CONTEXT_LINES,
		timeout: DIFF_TIMEOUT_MS
	})
	if (!patch) return { problem: "slow" }

	const rows: CodeRow[] = []
	for (const hunk of patch.hunks) {
		let old = hunk.oldStart
		let current = hunk.newStart
		if (rows.length || Math.max(old, current) > 1) rows.push(row("gap", "", null, null))
		for (const line of hunk.lines) {
			const text = line.slice(1)
			if (line[0] === "+") rows.push(row("added", text, null, current++))
			else if (line[0] === "-") rows.push(row("removed", text, old++, null))
			else if (line[0] === " ") rows.push(row("same", text, old++, current++))
		}
	}
	return { rows }
}
