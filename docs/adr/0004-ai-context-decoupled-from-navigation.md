# AI Context Decoupled from Document Navigation

The Document Navigation panel (outline tree + page thumbnails) and Quester's chat context are intentionally decoupled. Browsing thumbnails or scrolling the outline does not feed into the AI's context window. Quester only knows about (a) the `currentPage` the user actively navigated to (by clicking an outline item, thumbnail, or stepper command), (b) pages explicitly pinned via `@-mentions` in the composer, and (c) pages the planner decides are relevant. This prevents casual browse activity from polluting the chat context with irrelevant pages, saving tokens and avoiding context drift.

**Status:** accepted

**Considered Options:**
- **Feed visible thumbnail pages into AI context:** Rejected — scrolling thumbnails is a browse/scan intent, not an interrogation intent. Coupling them would feed wrong pages into context, and rendering screenshots for all visible thumbnails causes memory/GPU strain.
- **Show AI-relevant pages in navigation panel (suggested pages highlighted):** Deferred — valuable but not yet implemented. The planner's selected pages could visually highlight in the outline to show the user what the AI is "seeing."

**Consequences:**
- If a user browses pages in the navigation panel and then asks a question, Quester may not know about those pages unless the planner independently selects them. This is correct behavior — the user's browse activity is not a question.
- A future enhancement could make Quester passively aware of the last N viewed pages (without adding them to context) for better suggestions or proactive help.
