import { useState } from 'react';
import type { FormEvent } from 'react';
import { Search } from 'lucide-react';

interface SearchBarProps {
  onSearch: (query: string) => void;
  initialQuery?: string;
}

export function SearchBar({ onSearch, initialQuery = '' }: SearchBarProps) {
  const [value, setValue] = useState(initialQuery);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = value.trim();
    if (query) onSearch(query);
  };

  return (
    <form className="search-bar" role="search" onSubmit={handleSubmit}>
      <Search size={18} className="search-bar__icon" aria-hidden="true" />
      <input
        type="search"
        className="search-bar__input"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Search songs, artists, moods…"
        aria-label="Search YouTube"
      />
      <button type="submit" className="btn btn-primary" disabled={!value.trim()}>
        Search
      </button>
    </form>
  );
}
