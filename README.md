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
