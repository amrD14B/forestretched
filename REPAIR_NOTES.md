
# Repair notes

- Hardened JSON import validation: validates archive version/theme, profile fields, and the required record collections before changing live data.
- Added an explicit replace-or-merge choice. Merge combines records by ID and imported records update matching IDs.
- Invalid JSON is rejected with a message that the current archive remains unchanged.
- If the saved localStorage archive cannot be parsed, the original raw value is copied to a timestamped recovery key when browser storage permits, rather than being silently discarded.
- No new runtime dependencies were added.
- Build verification remains outstanding because this environment has no npm package cache and the npm registry could not be reached.
