// The settings moved into `app.html`. The browser's extension options and bookmarks open this page.

/** New addresses of the old pages; everything below a page keeps its path. */
const MOVED_PAGES: Record<string, string> = {
  '/captured-data': '/settings/captured-data',
  '/copy': '/settings/tools/copy',
  '/crm-data-sync': '/settings/tools/crm-sync',
};

const path = location.hash.slice(1);
const page = Object.keys(MOVED_PAGES).find(
  (oldPath) => path === oldPath || path.startsWith(`${oldPath}/`),
);

location.replace(`app.html#${page ? path.replace(page, MOVED_PAGES[page]!) : '/settings/general'}`);
