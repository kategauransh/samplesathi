# SampleSathi — sample-to-report tracker for small diagnostic labs

**Live demo:** https://kategauransh.github.io/samplesathi/ (deploy this folder with GitHub Pages; see steps below)

A small lab gets a patient at the counter, collects a sample, sends it to the lab desk, waits for the report and then calls the patient to say "report ready". Most small labs run this on paper and phone calls. SampleSathi turns that into one simple board.

This is an independent product project. I built it after reading the CrelioHealth Product Associate job post, to understand one small part of the lab workflow (sample collection to report delivery) and to test my product thinking with a working demo.

## The problem

- Reception writes the patient details on paper. Sample IDs are easy to mix up.
- The lab desk does not know which sample is late today, unless someone checks every file.
- Patients call the lab to ask if the report is ready.

## Who it is for

| User | What they need |
| --- | --- |
| Receptionist / phlebotomist | Register a sample in under 30 seconds on a phone or PC |
| Lab desk | See the queue, move samples forward, spot overdue samples |
| Lab owner | Know how many samples are pending, ready and delivered today |

## What the app does

1. **Register a sample** — patient name, 10-digit mobile, test, Routine or Urgent, optional note. The app gives the next sample ID (`SS-0001`, …) and sets the promised time (TAT) from the test and priority.
2. **Track stages** — `Collected → In Lab → Report Ready → Verified → Delivered`. Every stage is time-stamped in a history.
3. **Catch delays** — each sample shows "Due in 4h" or "Overdue by 2h 10m". The top tiles show pipeline, ready, delivered today and overdue counts.
4. **Tell the patient** — when a report is ready, one tap copies a ready WhatsApp message with the patient's first name, test, sample ID and lab name.
5. **Find anything** — search by name, phone or sample ID, and filter by stage.

## What is real and what is demo data

- The app works in the browser. Data is saved in `localStorage`, so it stays on one device.
- Test prices (₹250–₹1200), TAT values (4–24 hours) and the six sample patients are **sample data** for the demo. They are not medical advice or real price lists.
- No login. One shared desk device is assumed.
- There is no server, no database and no real WhatsApp API yet. "Copy message" copies the text so the receptionist can paste it in WhatsApp.
- I tested the logic with an automated script (validation, ID generation, TAT, stage advance, overdue labels, stats) and clicked through the full flow in a DOM test (add sample → advance → copy button appears → filter → reset).

## Assumptions I made

1. Small labs care most about **TAT and patient calls**, more than fancy dashboards.
2. Reception is the busiest screen, so "New sample" is one tap from the home view.
3. Urgent samples get **half the routine TAT** (round up like 6h → 3h, 24h → 12h), minimum 1 hour.
4. Phone number is the patient ID in practice. The same phone can have more than one sample.
5. Report delivery happens at the counter. A WhatsApp API, PDF report upload and barcode printing are next steps, not day-one needs.

## What I would measure with a real lab

- **TAT adherence:** % of samples delivered inside the promised time.
- **Overdue count per day:** how many samples cross the promised time.
- **Time from "Report Ready" to "Delivered":** how long the patient waits after the report is ready.
- **Samples registered per day at the desk:** to check if registration really takes under 30 seconds.
- **How many labs still call the patient after using the app.**

## What I would build next (in order)

1. Pilot with one small lab for two weeks and watch the desk without helping.
2. Barcode / sample ID label printing, so the ID on the tube matches the app.
3. WhatsApp Business API so the ready message goes out without copy-paste.
4. Report PDF upload and a simple doctor referral field.
5. Login with two roles (reception and lab desk) once more than one device is used.

## Run it locally

No build step, no dependencies.

```bash
# Option 1: open the file
#   double-click index.html

# Option 2: local server
python3 -m http.server 3003
# open http://localhost:3003
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure and dialogs |
| `styles.css` | Styling and mobile layout |
| `logic.js` | Pure logic: tests, TAT, validation, IDs, stage advance, stats |
| `app.js` | UI: render, events, localStorage |
| `README.md` | This file |

## Publish on GitHub Pages

1. Create a new public repo `samplesathi` on GitHub under `kategauransh`.
2. Push these files to the `main` branch (root, not a subfolder):
   ```bash
   cd labsathi
   git init -b main
   git add .
   git commit -m "SampleSathi: sample-to-report tracker demo for small diagnostic labs"
   git remote add origin https://github.com/kategauransh/samplesathi.git
   git push -u origin main
   ```
3. Repo → **Settings → Pages → Source: Deploy from a branch → main / (root)**.
4. Live link: `https://kategauransh.github.io/samplesathi/` (takes a minute or two).
5. Add repo topics: `product-demo`, `healthcare`, `lims`, `lab-management`, `vanilla-js`, `workflow`.

## Honest limits

I have not tested this with a real lab. It is a demo to show how I think about a workflow, not a certified medical product. No patient data should be entered in the hosted demo.
