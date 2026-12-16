Forestretched JARVIS Part 4 — Quest Action Interpreter

Adds authenticated POST /api/jarvis/action. Gemini converts a typed request into a validated create_quest proposal. The app must preview and ask for confirmation before saving.

Included: worker/index.ts, Part 1 quest scheduling helper for reference, integration notes.

This is an integration patch, not a standalone deployable app. It does not yet include the final interactive confirmation UI. Do not claim quest creation works until that UI is connected and tested.
