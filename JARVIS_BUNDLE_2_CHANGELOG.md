# Bundle 2 changelog

- Replaced the old read-only/voice-enabled JARVIS interface with a typed-only command interface.
- Added structured Gemini responses for create quest, add journal entry, and move plan task proposals.
- Added frontend validation and explicit confirmation/cancellation before archive mutation.
- Connected confirmed actions to the existing `ArchiveData` updater in `App.tsx`.
- Reworked Worker instructions and response handling for JSON action proposals.
- Kept Supabase auth validation and the existing archive persistence architecture.
- Fixed daily quest rollover to preserve future-dated custom daily quests.
- Added Cloudflare Worker static-assets binding and documented runtime variables.
