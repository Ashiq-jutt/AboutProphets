# ProphetMuhammad.com — Scraped Data

**Source:** [https://www.prophetmuhammad.com/](https://www.prophetmuhammad.com/)  
**Scraped:** August 8, 2026

## Folder Structure

```
files/
├── INDEX.md              ← This file
├── meta.json             ← Scrape metadata
├── homepage/
│   ├── data.json         ← Intro text, quick facts, book list, featured akhlaq
│   └── content.md        ← Human-readable homepage content
├── facts/
│   ├── facts.json        ← 48 quick facts with references
│   └── facts.md
├── akhlaq/
│   ├── index.json        ← All 108 akhlaq article links
│   └── articles/         ← Each article as .json + .md
├── reminders/
│   └── reminders.json    ← 50 Qur'an & Hadith reminder image records
├── images/
│   ├── assets/images/    ← Logos, book icons, UI assets
│   └── assets/images/reminders/  ← Reminder poster images
├── pages/
│   ├── site_privacy.json/.md
│   ├── site_terms.json/.md
│   ├── sadaqah.json/.md
│   └── volunteer.json/.md
└── hadith/
    ├── summary.json      ← Total hadith count (when scrape completes)
    ├── bukhari/
    │   ├── index.json    ← Book metadata + chapter list
    │   └── chapters/     ← One JSON file per chapter with all hadith
    ├── muslim/
    ├── abudawud/
    └── ... (16 books total)
```

## Content Summary

| Section | Count | Format |
|---------|-------|--------|
| Homepage intro | 1 page | JSON + MD |
| Homepage quick facts | 30 | JSON |
| Quick Facts page | 48 | JSON + MD |
| Akhlaq articles | 108 | JSON + MD each |
| Reminder images | 50 | JPG + JSON index |
| Hadith books | 16 | JSON per chapter |
| Site assets/images | 33+ | SVG, PNG, JPG |

## Hadith Books Included

1. Sahih Al Bukhari (صحيح البخاري)
2. Sahih Muslim (صحيح مسلم)
3. Sunan Abi Dawud (سنن أبي داود)
4. Jami` at-Tirmidhi (جامع الترمذي)
5. Sunan an-Nasa'i (سنن النسائي)
6. Sunan Ibn Majah (سنن ابن ماجه)
7. Mishkat al-Masabih (مشكاة المصابيح)
8. Musnad Ahmad (مسند أحمد)
9. Bulugh al-Maram (بلوغ المرام)
10. Ash-Shama'il Al-Muhammadiyah (الشمائل المحمدية)
11. Al-Adab Al-Mufrad (الأدب المفرد)
12. 40 Hadith Nawawi (الأربعون النووية)
13. 40 Hadith Qudsi (الحديث القدسي)
14. Riyad as-Salihin (رياض الصالحين)
15. Al-Targhib wal-Tarhib (الترغيب والترهيب)
16. Muwatta Imam Malik (موطأ الإمام مالك)

## Hadith JSON Format

Each chapter file (`hadith/{book}/chapters/{n}.json`) contains:

```json
{
  "bookSlug": "bukhari",
  "chapterNum": 1,
  "title": "...",
  "chapterTitles": ["..."],
  "hadithCount": 7,
  "hadiths": [
    {
      "number": 1,
      "id": 1,
      "title": "Sahih Al Bukhari 1",
      "english": "...",
      "arabic": "...",
      "grade": "Grade: Sahih",
      "reference": "REFERENCE: ..."
    }
  ]
}
```

## Re-run Scraper

```bash
node scrape.js                  # Full scrape
node scrape.js --skip-hadith    # Content + images only
node scrape.js --only-hadith    # Hadith books only
node scrape.js --book=bukhari   # Single book
```

Progress log: `files/hadith-scrape.log`
