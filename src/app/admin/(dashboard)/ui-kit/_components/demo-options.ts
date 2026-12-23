/** Options the select and combobox examples share. */
export const SKILLS = [
  { value: "react", label: "React", group: "Frontend" },
  { value: "next", label: "Next.js", group: "Frontend" },
  { value: "tailwind", label: "Tailwind CSS", group: "Frontend" },
  { value: "node", label: "Node.js", group: "Backend" },
  { value: "express", label: "Express", group: "Backend" },
  { value: "graphql", label: "GraphQL", group: "Backend", disabled: true },
  { value: "postgres", label: "PostgreSQL", group: "Data" },
  { value: "redis", label: "Redis", group: "Data" },
];

/** The same kind of list without groups. */
export const LANGUAGES = [
  "Arabic",
  "Bengali",
  "Dutch",
  "English",
  "French",
  "German",
  "Hindi",
  "Japanese",
  "Portuguese",
  "Spanish",
  "Turkish",
  "Urdu",
].map((label) => ({ value: label.toLowerCase(), label }));

export const STATUSES = [
  { value: "draft", label: "Draft", description: "Only you can see it." },
  { value: "published", label: "Published", description: "On the site." },
  { value: "archived", label: "Archived", description: "Hidden, but kept." },
];

const CITIES =
  "Amsterdam Athens Berlin Cairo Dhaka Dubai Helsinki Istanbul Jakarta Kyoto Lagos Lisbon London Madrid Nairobi Oslo Paris Rome Seoul Singapore Sydney Tokyo Toronto Vienna Zurich".split(
    " ",
  );

/** Stands in for a server search: answers after a moment. */
export function searchCities(query: string) {
  const wanted = query.toLowerCase();
  return new Promise<{ value: string; label: string }[]>((resolve) => {
    setTimeout(() => {
      resolve(
        CITIES.filter((city) => city.toLowerCase().includes(wanted))
          .slice(0, 8)
          .map((city) => ({ value: city, label: city })),
      );
    }, 500);
  });
}
