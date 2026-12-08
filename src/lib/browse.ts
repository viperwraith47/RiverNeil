export const BROWSE_CATEGORIES: ReadonlyArray<{
  slug: string;
  title: string;
}> = [
  { slug: "chill", title: "Chill" },
  { slug: "focus", title: "Focus" },
  { slug: "workout", title: "Workout" },
  { slug: "party", title: "Party" },
  { slug: "study", title: "Study" },
  { slug: "sleep", title: "Sleep" },
  { slug: "nostalgia", title: "Nostalgia" },
  { slug: "trending", title: "Trending" },
];

export function browseCategoryTitle(slug: string): string {
  return (
    BROWSE_CATEGORIES.find((category) => category.slug === slug)?.title ?? slug
  );
}
