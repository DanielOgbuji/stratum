import { db } from "~/lib/db"
import type { Message } from "~/hooks/ai/use-ai-messages"

export async function deleteRevertedMessagesFromDb(
  sessionId: string,
  targetMessage: Message
): Promise<void> {
  try {
    const records = await db.chatHistory
      .where("sessionId")
      .equals(sessionId)
      .toArray()

    const idsToDelete: number[] = []
    for (const r of records) {
      if (r.id === undefined) continue
      if (targetMessage.id !== undefined) {
        if (r.id >= targetMessage.id) idsToDelete.push(r.id)
      } else if (r.timestamp >= targetMessage.timestamp.getTime()) {
        idsToDelete.push(r.id)
      }
    }

    if (idsToDelete.length > 0) {
      await db.chatHistory.bulkDelete(idsToDelete)
    }
  } catch (error: unknown) {
    console.error("Failed to delete reverted messages from history:", error)
  }
}
