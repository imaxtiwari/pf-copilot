# Agent rules

- Work only on the issue you were triggered from. Do not expand scope.
- Never merge, never push to main, never edit .github/workflows, CODEOWNERS, or this file.
- Add or update tests for every behaviour change. Run the tests before opening the pull request.
- Keep changes small and readable. No new dependency without saying why in the pull request.
- Never print, log, or commit secrets or API keys.
- In the pull request, state what changed, how it was tested, and what is still uncertain.
- This is a TypeScript project. Run npm install, then the typecheck and test scripts from package.json before opening the pull request. If a script does not exist, say so in the pull request.
- PF Copilot is an educational tool for Indian retail investors, not investment advice. Never add copy that promises returns or gives personalised financial advice.
