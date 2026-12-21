import type { Collection, ObjectId } from "mongodb"
import { getDb, LOYALTY_PROGRAMS_COLLECTION } from "@/db/mongo"
import { computeQuote, isProgramLive, type LoyaltyProgramDoc, type LoyaltyQuote, type PartnerType } from "./loyalty.model"

const programs = (): Collection<LoyaltyProgramDoc> => getDb().collection(LOYALTY_PROGRAMS_COLLECTION)

/** The partner's live offer, or null. */
export async function getLiveProgram(partnerType: PartnerType, partnerId: ObjectId): Promise<LoyaltyProgramDoc | null> {
  const p = await programs().findOne({ partnerType, partnerId })
  return p && isProgramLive(p) ? p : null
}

/** Price breakdown with the partner's live offer applied (discount → lower payable, cashback → credit later). */
export async function quoteForPartner(partnerType: PartnerType, partnerId: ObjectId, amount: number): Promise<LoyaltyQuote> {
  return computeQuote(await getLiveProgram(partnerType, partnerId), amount)
}
