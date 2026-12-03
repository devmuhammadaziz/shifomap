import { connectMongo } from "./mongo.js"
import { createBot, startPolling } from "./bot.js"
import { syncLinkedUsers } from "./users.js"

const bot = createBot()

await connectMongo()
await syncLinkedUsers().catch((err) => console.error("[notify] user sync", err))
startPolling(bot)
console.log("[notify] doctor notification bot is running")
await bot.launch()

process.once("SIGINT", () => bot.stop("SIGINT"))
process.once("SIGTERM", () => bot.stop("SIGTERM"))
