# protokolsys

## Site search

The shared navigation links to `/search.html`. Search runs in the browser on public page titles, summaries, and headings. It does not send search terms to a server or put them in the URL.

After adding or updating pages, run `python3 scripts/build-site-search.py` from the repository root and commit the updated `data/site-search.json`. New URLs added to `sitemap.xml` can match by URL words before the richer index is rebuilt. Run `python3 scripts/sync-site-navigation.py` to refresh the shared navigation where appropriate.
