# AI log

## Tools I used

Claude chats covered brainstorming, the spec and the scoring model. ChatGPT chats are linked under Full history. T3 Code coordinated implementation and testing. Claude Code helped with the scoring spec, the answer key and drafts 1 and 2, as the Git history records. OpenAI Codex with GPT-6.3 Astra, at medium reasoning effort on two profiles, built most of draft 3. Claude Opus 5.6 then reviewed it and fixed what the review found. Agents worked on the calculations, geographic research, UI, persistence, documentation and tests. Web research checked published tax and insurance estimates. Playwright and browser screenshots helped check the rendered result.

## Three prompts that mattered

1. [Draft 1](DRAFT_1_PROMPT.md) asked for a working investor marketplace using the supplied listings. The result connected the financial model to property editing and a persistent shortlist.
2. [Draft 2](DRAFT_2_PROMPT.md) asked for a faster way to find three deals. The redesign put qualifying properties first and emphasized cash, profit and returns.
3. The final brief described an unexpectedly high ROI after experimenting with a property. It called for temporary edits, explicit Apply and Discard, stress-adjusted ranking and a separate sell-versus-hold comparison. The resulting editor previews changes on one property, and the score and strategy recommendation now answer different questions.

## Where the AI was wrong

The first implementation of the unsaved-change prompt relied on browser history events that arrived too late in Chromium. A test opened a property from a filtered preview, changed repairs, and pressed Back. The list appeared without giving the investor a choice. Intercepting traversal earlier fixed Chromium, but WebKit then failed to return to the list after Discard. The two paths now have separate handling. The same test covers desktop Chrome, Android Chromium and iPhone WebKit.

A later review found a mistake that every test had missed. Deleting a $27,000 repair budget one key at a time left $2 behind, because each shorter number was briefly valid. Overview then showed a 69.8% flip return, and the $2 could be applied. An empty box now keeps the value from before typing, and a test repeats the same keystrokes.

## How I verified the work

The initial testing and math checks were done by me. The following was an independent Python answer key that checks calculations for 30 supplied and 300 synthetic listings. For 754 Mesquite Dr, a $360,000 resale less 7.5% selling costs leaves $333,000. Dividing $26,201.20 annual rental profit by those proceeds and adding 3% gives a 10.87% hold return. That falls within two percentage points of the 10% alternative.

The final local run passed 696 unit and integration tests plus 549 browser cases. Another 36 browser cases were skipped for platform-specific reasons. Tests include a vertical swipe across a slider, delayed saves followed by reset, and comparing applied changes after refresh.

## What I did without AI

The [idea history](IDEA_HISTORY.md) records the product direction, including mobile use, a top three and editable assumptions. The walkthrough exposed a suspicious return that required investigation. It did not prove what caused that particular adjustment. I would require independent checks of financial assumptions, return periods and the effect of a reset before relying on generated code.

Essentially, research into better math formulas when I felt that what AI gave the first time was not enough. Human checks to emulate how users would behave and further research and optimization.

## Full history

The linked prompts and [build notes](BUILD_NOTES.md) are partial records. Full histories:

- ChatGPT: [chat 1](https://chatgpt.com/share/6b35c49b-56d0-83ea-b8c7-45350748ecc8), [chat 2](https://chatgpt.com/share/6b35c4fb-bef0-83ea-8b06-85c96a1359f6), [chat 3](https://chatgpt.com/share/6b35c50c-ca10-83ea-be27-658f30906f36)
- Claude: [planning and spec](https://claude.ai/share/75d35af9-8005-49d1-bca9-37890dc8f4ce), [scoring model](https://claude.ai/share/a90e8171-4139-46e9-8678-f266da05118a)
- T3 Code, covering Claude Code and Codex: a zip file attached to the submission
