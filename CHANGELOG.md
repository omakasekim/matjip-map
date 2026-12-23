# Changelog

## [1.1.0] - 2026-12-24

### Fixed

- Merged 531 duplicate entries (the same restaurant under a Japanese or Korean and a romanised name). The total is now 10,494 instead of 11,025. Old links and favourites still open the merged entry.
- Typing quickly could leave thousands of pins of an earlier search on the map.
- Naver and Kakao links of Michelin entries searched for the floor number of the English address; Google links of entries known only by coordinates could open another branch.
- Corrected 970 sub-region labels, hidden characters, notices among the menus and a placeholder price. Removed a mobile phone number.
- Names are escaped in map tooltips. Discord blocks stay under 2,000 characters with a long search.
- Map buttons overlapped on phones and had no background; zooming the page was blocked; location refusal opened an alert box.

### Added

- Search ignores spacing, accents, kana type and character variants, understands Korean initial consonants, and links common foods and places in Korean, Japanese, Chinese and English.
- The grade filter is part of the sharing link, and each restaurant has a copy-link button.
- Notes on uncertain entries, and the date of prices and ratings.
- Messages when the map background or the data cannot be loaded, with a retry button.
- Keyboard and screen reader support for pins, card, filters and the export dialog.
- `npm run lists` makes the Markdown lists from `places.json`; a test checks that they agree.

### Changed

- The web font from cdn.jsdelivr.net is gone: map tiles are the only third-party request. OpenStreetMap and CARTO are credited with links.
