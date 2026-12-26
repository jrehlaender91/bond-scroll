#!/bin/bash
# Type-check and tests before Claude finishes. On failure Claude gets the error and keeps working.
cd "$CLAUDE_PROJECT_DIR" || exit 0
[ -d node_modules ] || exit 0
{ npx tsc -p tsconfig.app.json --noEmit && npm run -s test; } 1>&2 || exit 2
