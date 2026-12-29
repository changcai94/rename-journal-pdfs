function articleFilename(downloadUrls, referrer, scienceDirectPii) {
  const meta = (name) => document.querySelector('meta[name="' + name + '" i]')?.content.trim();
  const pdf = meta('citation_pdf_url');
  const matches = (url) => {
    try {
      const absolute = new URL(url, document.baseURI);
      absolute.hash = '';
      return downloadUrls.includes(absolute.href);
    } catch {
      return false;
    }
  };

  const pii = location.hostname === 'www.sciencedirect.com'
    && location.pathname.match(/^\/science\/article\/(?:abs\/)?pii\/([A-Z0-9]{17})\/?$/)?.[1];
  // Signed PDF links can change between the article page and the download.
  const scienceDirectMatch = pii && (pii === scienceDirectPii || downloadUrls.some((url) => {
    const { hostname, pathname } = new URL(url);
    if (hostname === 'www.sciencedirect.com') {
      return pathname === '/science/article/pii/' + pii + '/pdfft'
        || pathname === '/science/article/pii/' + pii + '/pdf';
    }
    return hostname === 'pdf.sciencedirectassets.com' && pathname.endsWith('/1-s2.0-' + pii + '/main.pdf');
  }));

  const tandfDoi = location.origin === 'https://www.tandfonline.com'
    && location.pathname.match(/^\/doi\/(?:abs\/|full\/)?(10\.\d+\/[^/]+)\/?$/i)?.[1].toLowerCase();
  const tandfMatch = tandfDoi && downloadUrls.some((url) => {
    const { origin, pathname } = new URL(url);
    return origin === location.origin && pathname.toLowerCase() === '/doi/pdf/' + tandfDoi;
  });

  if ((!pdf || !matches(pdf)) && !scienceDirectMatch && !tandfMatch) {
    if (location.href.split('#')[0] !== referrer) return;
    const pdfLinks = Array.from(document.links).filter((link) =>
      /^(?:(?:download|view|read|full[- ]text)\s+(?:the\s+)?(?:article\s+)?)?pdf$/i
        .test((link.getAttribute('aria-label') || link.textContent || '').replace(/\s+/g, ' ').trim())
    );
    const targets = [...new Set(pdfLinks.map((link) => link.href))];
    if (targets.length !== 1 || !matches(targets[0])) return;
  }

  const title = meta('citation_title');
  const author = meta('citation_author');
  const firstAuthor = !author && pii
    ? document.querySelector('#author-group [data-xocs-content-type="author"], #author-group .author')
    : null;
  const visibleSurname = firstAuthor?.querySelector('.surname')?.textContent.trim();
  const date = meta('citation_publication_date') || meta('citation_date');
  const year = date?.match(/^(?:18|19|20)\d{2}\b/)?.[0];
  const metadata = { title: Boolean(title), author: Boolean(author || visibleSurname), year: Boolean(year),
    journal: Boolean(meta('citation_journal_title')) };
  if (!Object.values(metadata).every(Boolean)) return { metadata };

  // shortcut: unstructured given-name-first metadata can lose surname particles, use structured author data when supported.
  const surname = visibleSurname || (author.includes(',')
    ? author.split(',')[0]
    : author.replace(/\s+(?:Jr\.?|Sr\.?|II|III|IV)$/i, '').split(/\s+/).at(-1));

  const words = (value) => value.normalize('NFC').match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[-’'][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu) || [];
  // English word cues rank topic phrases without sending article metadata to a service.
  const separator = /\b(?:of|in|on|for|and|or|to|with|by|from|at|is|are|as|between|among|using)\b|[:;,.!?]/i;
  const filler = /^(?:a|an|the|approach|estimation|association|associations|effect|effects|impact|study|analysis|review|research|methods?|results?|articles?|journals?|science|introduction)$/i;
  const qualifier = /^(?:chronic|acute|long-term|short-term|novel|new)$/i;
  const topicWords = (value) => {
    const phrase = words(value).filter((word) => !filler.test(word));
    while (phrase.length && qualifier.test(phrase[0])) phrase.shift();
    return phrase;
  };
  const titlePhrases = title.split(separator).map(topicWords).filter((phrase) => phrase.length);
  const titleTerms = new Set(titlePhrases.flat().map((word) => word.toLowerCase()));
  const overlap = (phrase) => phrase.filter((word) => titleTerms.has(word.toLowerCase())).length;
  const keywordPhrases = (value) => (value || '').split(/[,;]/).map(topicWords).filter((phrase) => phrase.length);
  const articleKeywords = keywordPhrases(meta('citation_keywords'));
  const pageKeywords = keywordPhrases(meta('keywords')).filter((phrase) => overlap(phrase) === phrase.length);
  const keywords = [...articleKeywords, ...pageKeywords];
  keywords.sort((left, right) => overlap(right) - overlap(left));
  const titleTopic = titlePhrases.find((phrase) => phrase.length >= 2) || titlePhrases[0] || [];
  const topic = keywords.length ? keywords[0].slice(0, 4) : titleTopic.slice(0, 3);
  const safeSurname = words(surname).join('-').slice(0, 50);
  if (safeSurname && topic.length) {
    return { metadata, filename: year + '_' + safeSurname + '_' + topic.join('-').slice(0, 72) + '.pdf' };
  }
  return { metadata };
}

async function suggestedFilename(item, scienceDirectPii, trace) {
  const urls = [item.url, item.finalUrl].filter(Boolean).map((url) => url.split('#')[0]);
  const referrer = (item.referrer || '').split('#')[0];
  const tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] });
  const candidates = tabs.filter((tab) => Boolean(tab.incognito) === Boolean(item.incognito));
  if (trace) Object.assign(trace, { tabs: candidates.length, injectionFailures: 0, matchingTabs: [] });
  const results = await Promise.all(candidates.map(async (tab) => {
    try {
      const [frame] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: articleFilename,
        args: [urls, referrer, scienceDirectPii ?? null]
      });
      if (frame?.result && trace) trace.matchingTabs.push(frame.result.metadata);
      return frame?.result?.filename;
    } catch {
      if (trace) trace.injectionFailures++;
    }
  }));
  const names = [...new Set(results.filter(Boolean))];
  if (trace) trace.distinctSuggestions = names.length;
  if (names.length === 1) return names[0];
}

let diagnosticClaim = Promise.resolve(false);
chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
  const claim = diagnosticClaim.then(async () => {
    const { diagnostic } = await chrome.storage.session.get('diagnostic');
    if (diagnostic?.state !== 'armed') return false;
    await chrome.storage.session.set({ diagnostic: { state: 'running' } });
    return true;
  }).catch(() => false);
  diagnosticClaim = claim;
  claim.then((tracing) => determineFilename(item, suggest, tracing));
  return true;
});

function determineFilename(item, suggest, tracing) {
  const isPdf = item.mime?.split(';')[0].trim().toLowerCase() === 'application/pdf'
    || /\.pdf$/i.test(item.filename || '');
  const basename = (item.filename || '').split(/[\\/]/).at(-1);
  const filenamePii = basename.match(/^1-s2\.0-([A-Z0-9]{17})-main\.pdf$/)?.[1];
  const trustedSource = [item.url, item.finalUrl].filter(Boolean).some((url) => {
    const origin = new URL(url).origin;
    return origin === 'https://www.sciencedirect.com' || origin === 'https://pdf.sciencedirectassets.com';
  });
  const scienceDirectPii = trustedSource ? filenamePii : undefined;
  const allowed = Boolean(isPdf && (scienceDirectPii || /^https?:\/\//i.test(item.url)));
  const trace = tracing ? { event: true, isPdf, allowed, trustedSource, filenameHasArticleId: Boolean(filenamePii) } : null;
  const report = (outcome) => {
    if (trace) {
      chrome.storage.session.set({ diagnostic: { state: 'done', report: { ...trace, outcome } } })
        .catch(() => {});
    }
  };
  if (!allowed) {
    report('download skipped');
    suggest();
    return;
  }

  let pending = true;
  const timeout = setTimeout(() => {
    pending = false;
    report('lookup timed out');
    suggest();
  }, 1200);
  suggestedFilename(item, scienceDirectPii, trace).then(async (filename) => {
    // Chrome can briefly replace the PMC article document when opening a direct PDF download.
    if (filename || !/^https:\/\/pmc\.ncbi\.nlm\.nih\.gov\/articles\/PMC\d+\/pdf\/[^/?#]+\.pdf(?:[?#]|$)/i.test(item.url)) return filename;
    await new Promise((resolve) => setTimeout(resolve, 250));
    if (pending) return suggestedFilename(item, scienceDirectPii, trace);
  }).catch(() => {
    if (trace) trace.lookupFailed = true;
  }).then((filename) => {
    if (!pending) return;
    clearTimeout(timeout);
    if (filename) suggest({ filename, conflictAction: 'uniquify' });
    else suggest();
    report(filename ? 'suggestion sent' : 'browser default');
  });
}
