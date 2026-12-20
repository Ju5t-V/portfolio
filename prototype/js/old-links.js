// These sections lived on the old home page, which is now /about.
if (/^#(hero|now|lab|ai|timeline)$/.test(location.hash)) location.replace(`/about${location.search}${location.hash}`);
