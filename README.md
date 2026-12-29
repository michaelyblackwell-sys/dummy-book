# Dummy Book

A page that turns a Scrivener comic script into a rough comic you can flip through while you're still writing it.

![Dummy Book open to pages 4 and 5 of the sample script, with a giant POP and a third stick figure marked as a reveal on page 4](docs/book.png)

I write comic scripts in Scrivener, and the thing that kept pulling me out of the writing was keeping my pages straight. A reveal only works if the reader has to turn the page to get to it. Add one page near the front and every reveal after it can slip to the wrong side, and a script won't tell you that. A dummy book will. It's the folded paper mock-up that comic makers use to check their pages, and this one builds itself from the script.

It has no AI in it. It won't suggest a line, fix a line or comment on one. It only shows you what you wrote, with stick figures standing in for the art.

## Try it

1. Download [Dummy-Book.zip](https://github.com/michaelyblackwell-sys/dummy-book/raw/main/Dummy-Book.zip) and unzip it.
2. Open **Dummy Book.html** in Safari. If it opens somewhere else, right-click it and choose **Open With**, then **Safari**.
3. Press **Try the made-up sample** to look around, or drag in your own .scriv file from the Finder.

There's nothing to install, and it works with no internet.

## What it does

- **Shows your pages as a book.** Your dialogue is lettered at print size on left and right pages. A panel with too many words gets a red edge.
- **Puts someone in the panel.** Everyone who speaks gets a stick figure in their own color, with their balloon pointing at them. Someone marked (OFF) isn't drawn, and their balloon points off the panel. You can add or remove people yourself.
- **Watches your reveals.** Click a panel and mark it. If adding or cutting a page moves it off its page turn, you get a warning.
- **Try What If?** Temporarily insert blank pages, remove or reorder pages and see how the marked reveals and spreads would change. Close the preview to discard the experiment without editing your script or marks.
- **Follows along as you write.** Drag in the Scrivener project and the book updates a few seconds after you stop typing. Copy and paste works too.
- **Opens one issue at a time.** If a project holds several issues, pick the folder you want. Each one keeps its own marks.
- **Tells you when it isn't sure.** Everyone types captions and sound effects their own way, so a line it can't place gets a blue question mark, and you can correct it with a click.
- **Prints a copy to fold.** It saves a booklet PDF for letter paper, true-size pages, or a single page.

![Red warnings that two reveals slid off their page turns after a page was added](docs/reveal-warning.png)

## Your script stays yours

It reads your project and never writes to it. The page is blocked from connecting to the internet, so nothing sends your script anywhere. Your browser keeps a copy of the text and your marks so the book is there next time, and **Forget this script** in Settings clears them.

## What's been tested

- The rules that read a script and lay out the pages pass about 8,700 checks. They cover more than 100 ways of typing a sound effect or caption, plus 180,000 lines of random text to make sure no word goes missing without a flag.
- The page was run in WebKitGTK, a Linux browser built on the same engine as Safari, with made-up scripts and made-up Scrivener projects.
- It has **not** been tested on a real Scrivener project yet, and the booklet hasn't been checked on a real printer.

If a page comes out wrong, [open an issue](https://github.com/michaelyblackwell-sys/dummy-book/issues) and tell me how the line was typed. Please make up an example instead of posting your own script.

## Limits

- The panels are a plain grid and the people are stick figures. It checks your pacing, not your art.
- Safari makes you drag the project in again each time you reopen the page.
- It looks for headings like PAGE 1 and PANEL 1, the way Scrivener's comic script template sets them up.

## How it's built

Plain JavaScript, HTML and CSS, put together into one file by a short Python script. I came up with it and shaped it, and built it with help from Claude.

```
index.html       the finished page
Dummy-Book.zip   the same page with a how-to, for downloading
source/          the parts it's built from, and the sample script
tests/           the checks, and scripts that write two made-up Scrivener projects
build.py         rebuilds index.html and Dummy-Book.zip
```

To rebuild it: `python3 build.py`. To run the checks: `node tests/run-all.js`. Neither needs anything installed beyond Python 3 and Node.

## License

The code is under the [MIT license](LICENSE), so use it however you like. The fonts keep their own license, below.

## Fonts

The lettering is Comic Neue, Bangers and Patrick Hand, cut down to the characters needed. All three are under the SIL Open Font License 1.1, copied in [FONT-LICENSES.txt](FONT-LICENSES.txt).

Scrivener is made by Literature & Latte. This project isn't connected to them.
