export default {
  siteName: 'Stories of the Prophets',
  tagline: 'The lives of the twenty-five prophets named in the Qur’an',

  nav: {
    home: 'Home',
    prophets: 'Prophets',
    search: 'Search',
    bookmarks: 'Bookmarks',
    menu: 'Menu',
  },

  home: {
    heading: 'Stories of the Prophets',
    sub: 'Explore the life of each prophet named in the Qur’an.',
    allProphets: 'All prophets',
    readStory: 'Read the story',
    ready: 'Story available',
    awaiting: 'Awaiting content',
    filter: 'Filter prophets…',
    noMatches: 'No prophets match that name.',
    progress: '{{done}} of {{total}} stories available',
  },

  story: {
    backToAll: 'All prophets',
    minRead: '{{count}} min read',
    references: 'Qur’an references',
    referencesHint: 'Verses cited in this story.',
    translationBy: 'Translation: {{credit}}',
    notTranslated: 'This story has not been translated into your language yet — showing the English text.',
    previous: 'Previous prophet',
    next: 'Next prophet',
    save: 'Save',
    saved: 'Saved',
    copy: 'Copy',
    copied: 'Copied',
    source: 'Source',
    awaitingTitle: 'This story has not been added yet',
    awaitingBody:
      'The prophet list is complete, but the text for this story has not been ingested. Add it with the ingest script, then rebuild.',
  },

  search: {
    title: 'Search the stories',
    placeholder: 'Search…',
    button: 'Search',
    resultsFor: '{{count}} results for “{{query}}”',
    noResults: 'Nothing matched your search.',
    noResultsHint: 'Try fewer or different words.',
    minChars: 'Type at least 2 characters.',
    notTranslated: 'The stories have not been translated into your language yet. Switch to English to search them.',
    empty: 'No stories have been ingested yet, so there is nothing to search.',
  },

  bookmarks: {
    title: 'Bookmarks',
    subtitle: 'Passages you save are kept in this browser.',
    empty: 'You have not saved anything yet.',
    emptyHint: 'Open a story and press Save on any passage.',
    remove: 'Remove',
    clearAll: 'Clear all',
    confirmClear: 'Remove all saved passages?',
    count_one: '{{count}} saved passage',
    count_other: '{{count}} saved passages',
  },

  common: {
    loading: 'Loading…',
    error: 'Something went wrong.',
    retry: 'Try again',
    notFound: 'Page not found',
    notFoundHint: 'The page you are looking for does not exist.',
    backHome: 'Back to home',
    language: 'Language',
    skipToContent: 'Skip to content',
    close: 'Close',
  },

  lang: { en: 'English', ar: 'العربية', ur: 'اردو', hi: 'हिन्दी', fa: 'فارسی' },
};
