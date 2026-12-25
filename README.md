# Kaygold Exam Suite Mobile — Version 1.0.0

Android-first, fully offline exam app by **Kaygold Techies**, companion to the
Windows Kaygold Exam Suite. One app, two colour-differentiated halves:

- **🟣 Exam Designer (purple)** — for teachers: create exams, add/edit/delete
  questions (single, multiple, true/false, fill-in-the-blank), and bulk-import
  questions on the phone.
- **🔵 Exam Manager (navy)** — for students: timed exams with question palette,
  marking, review screen, auto-submit, results, history and practice retakes.

## Importing questions

In Exam Designer → **Import Questions / Exam File**, choose one or many files:

| Format | Notes |
| --- | --- |
| `.txt` / `.rtf` | Numbered or unnumbered questions, options A–D on lines or inline, `Answer: B`, answer key at the end |
| `.docx` (Word) | Text, **diagrams attach to their question**, **tables attach as exhibits** |
| `.pdf` | Text-based PDFs only. Scanned/image PDFs must be converted (OCR) first |
| `.xlsx` / `.xlsm` / `.csv` | Template columns: Question, Type, Option A–F, Correct, Explanation, Section, Topic, Marks, Complexity, Reference |
| `.kgexam` | Exam files from the Windows Exam Designer (unencrypted). Password-protected files: save a copy without a file password on the computer first |

Import destination: **Add to selected exam**, **Replace its questions**, or
**New exam**. Exams can be exported back as `.kgexam` (share/download) and open
in the Windows version — the format and checksum are identical.

## Exam Day Lockdown

Settings → **Apply Exam Day Lockdown** turns on all protections at once:
Practice Mode disabled, Show Answer disabled, result hidden after the exam
(candidate sees only “Exam submitted”; the result is still recorded for the
teacher), timer locked, Custom Exam disabled, pause off, and **leaving the app
during an exam is counted as a warning on the result**. Set an administrator
PIN so students cannot turn protections off or enter Exam Designer.

## Trial and activation

- 10-day trial (TEST VERSION banner), then the app locks until activated.
- Activation is **per phone**: Settings shows the phone's **Device Code**
  (`KE-XXXX-XXXX-XXXX`). The owner generates a key with the **same owner key
  generator as the desktop version** (`owner-tools/keygen.py` in the desktop
  package) using the exact school/organisation name + Device Code — Permanent
  or 1 Year. One key works on one phone only; a second phone needs its own key.
- **Never share the key generator, this source zip, or the GitHub repository.**
  Schools and students receive **only the APK**.

## Building the APK on GitHub (owner only)

1. Create a **new private** GitHub repository, e.g. `kaygold-exam-mobile`.
2. Unzip this package on your computer and upload **all files inside it** to
   the repository (not the zip itself).
3. ⚠️ **Hidden folder warning:** GitHub drag-and-drop upload skips the hidden
   `.github` folder. After uploading, check whether `.github/workflows/build-android.yml`
   exists in the repo. If it is missing, create it manually:
   **Add file → Create new file**, type the path
   `.github/workflows/build-android.yml`, paste the contents of that file from
   this package, and commit on branch **main**.
4. The workflow runs the unit tests, generates launcher icons, and builds the
   APK. When the Actions run shows a green tick, download the
   **KaygoldExamMobile-debug-apk** artifact, rename the APK
   `KaygoldExamMobile-1.0.0.apk`, and install it on your own phone first.
5. Test on your phone (import a Word file with diagrams, take the sample exam,
   try Exam Day Lockdown). Only then send the **APK alone** to schools/students
   (e.g. by WhatsApp).

## Development

```bash
npm test          # core tests: parsers, scoring, licensing, lockdown
npm run serve     # preview www/ in a browser
```

- `www/js/core.js` — pure logic (parsers, scoring, licensing); no network, no CDN.
- `www/js/app.js` — UI; data persists in localStorage; backup/restore in Settings.
- Capacitor 6 wraps `www/` for Android. iPhone can be added later from the same code.

## Known limitations (v1.0.0)

- PDF import is text-only and best-effort: scanned PDFs and PDF images are not read.
- Password-protected `.kgexam` files must be re-saved without a password on desktop.
- Advanced desktop question types (build-list, hot-area, etc.) display in
  imported exams but are best authored on the computer; the phone editor covers
  single/multiple/true-false/fill-blank.
- Leaving-app warnings are recorded, but Android cannot fully prevent app switching.
