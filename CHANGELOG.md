# Changelog

## Taylor & Francis reader downloads

- Match the main PDF to the open article by DOI. Verified with a controlled Chrome test.

## PubMed Central direct downloads

- Retry the citation lookup once if Chrome temporarily switches away from the article while starting a direct PDF download.

## Topic-based PDF filenames

- Rank article keywords by how closely they match the title.
- Skip generic page labels and favor short subject phrases when useful keywords are missing. For example, use `Air-Pollution` for a title about chronic air pollution effects.
