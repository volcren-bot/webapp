import { extraSessionFee } from "#lib/server/payments.server"
import { revokeGrant } from "./script.server"

export const load = async () => ({ extraSessionFee: await extraSessionFee() })

export const actions = { revokeGrant }
