# Product Judgement Challenge

[Play the hosted challenge](https://product-judgement-challenge.red-wood-4702.chatgpt.site/)

Choose Product Owner, Product Manager, or AI Product Manager to play an eight-question round from that role's 24 scenarios. Every answer includes a rationale. Choose timed or untimed practice before starting, and use the top-right control to switch between light and dark.

Open the standalone `index.html` in a browser to play locally. The question bank and source credits are included in the file.

## Development

Use Node.js 24 and run:

```sh
npm ci
npm run lint
npm run build
```

The build inlines the page, CSS, question bank and browser bundle into `index.html`. Edit the authored files in `src/` and rebuild. Quiz rotation and scoring live in `src/quiz.js`; the countdown lives in `src/countdown.js`.

## Practice and publishing

The bank has 104 original scenarios. Keep each question's options within 15% of their average length and assign one of the competencies in `src/quiz.js`. Run `npm run check:bank` after editing the bank.

`npm test` exercises the Vercel build, including its content security policy. Run `npx playwright install chromium` before the first test run. After changing browser code or questions, run `npm run csp` to refresh the inline script hashes and `npm run build` to regenerate the standalone page.

Vercel serves `dist/`, including the social image, the font, and a self-contained HTML download. Scores are for practice and answer keys ship in the browser bundle. The app stores the theme preference and missed question IDs locally.
