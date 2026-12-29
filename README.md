# Rename Journal PDFs

I got tired of renaming papers by hand. If you did too, this is for you.

A small Chrome extension for researchers who download journal articles and want filenames that are easier to sort and recognize. Built by [@changcai94](https://github.com/changcai94).

## Install

1. On GitHub, select **Code → Download ZIP** and extract it to a folder you can keep.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Select **Load unpacked** and choose the extracted folder containing `manifest.json`.

## Download an article

Open the publisher’s article page and click its PDF download button as usual. The extension automatically suggests a filename like `2026_Shi_Particulate-matter.pdf` using the publication year, first author’s surname, and a keyword phrase or words from the title.

If the PDF opens in Chrome’s built-in viewer, keep the article page open when you click **Download**. Chrome keeps its usual filename when the extension cannot confidently match the PDF or find enough citation information. Duplicate names can receive a counter from Chrome.

## PubMed Central downloads

For articles with a free full-text copy on PubMed Central (PMC), open the PMC article and click its **PDF** link. With Chrome set to **Download PDFs**, this flow was verified on a live PMC article. If Chrome opens the PDF in its built-in viewer, the viewer’s separate **Download** action remains unverified.

## Troubleshoot one download

In Chrome’s **Extensions** menu, open **Rename Journal PDFs** and select **Trace next download**. Retry the download, then reopen the popup to see the report. It records status flags and counts only. The extension reads citation information locally, and the report stays in the browser session.

## Limitations
Live renaming was confirmed in Chrome on ScienceDirect, PubMed Central and some publisher pages. However, the add-on coverage depends on publisher metadata and download behavior. Edge and the built-in PDF viewer’s separate **Download** action have not been verified live.

## License

[MIT](LICENSE)
