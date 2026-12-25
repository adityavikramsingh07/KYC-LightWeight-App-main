# KYC Demo

A small web app that shows how an online identity check works: a person uploads an ID document, takes a selfie, and waits while a reviewer approves or rejects it. In English and Hindi.

![Tests](https://github.com/adityavikramsingh07/KYC-LightWeight-App-main/actions/workflows/tests.yml/badge.svg)

> **This is a learning project.** Please do not upload a real ID. It is not connected to any government service.

| Apply | Review |
|---|---|
| ![Form with a sample document and a selfie](docs/apply.png) | ![Reviewer page with approve and reject buttons](docs/review.png) |

## What it does

- Takes a JPG, PNG or PDF document and a selfie from the camera (or a photo, if there is no camera)
- Shows the status live, and still shows it after the page is closed and opened again
- Gives the reviewer a separate page to see both files and decide
- Works in English and Hindi, on phones and computers

## How it protects ID photos

| Risk | What the app does |
|---|---|
| Strangers opening an uploaded ID | Files are only sent to someone with the admin token |
| Guessing another person's status | Every application has a random ID, not 1, 2, 3 |
| Keeping photos for too long | Both photos are **deleted** when the reviewer decides |
| Harmful files with a fake name | The first bytes are checked, not the file name. The limit is 5 MB |
| Photos ending up on GitHub | The `data/` folder is in `.gitignore` |

## Run it

You need Node.js 20.11 or newer.

```bash
git clone https://github.com/adityavikramsingh07/KYC-LightWeight-App-main.git
cd KYC-LightWeight-App-main
npm install
npm run build
npm start
```

- Apply at http://localhost:4000
- Review at http://localhost:4000/review, with the admin token printed in the terminal

## Settings

| Name | Default |
|---|---|
| `ADMIN_TOKEN` | A new random one on every start |
| `PORT` | `4000` |
| `DATA_DIR` | `./data` |

## Work on it

```bash
npm run dev         # API on port 4000
npm run dev:web     # web page on http://localhost:5173
npm test            # upload, privacy and safety tests
```

```
server/app.js      API routes and checks
server/store.js    saves, finds and deletes applications
server/test/       tests
web/src/           React pages: Apply, Review and both languages
```

## Limits

A person compares the two photos. There is no automatic face match and no check that the document is real. Before real use it would also need user accounts, encrypted storage, HTTPS and a record of who decided what.

Built with Node.js, Express, React and Vite.
