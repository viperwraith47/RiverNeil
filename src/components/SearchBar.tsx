import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, SyntheticEvent } from "react";
import {
  Autocomplete,
  Box,
  Button,
  IconButton,
  ListSubheader,
  TextField,
} from "@mui/material";
import {
  CloseRounded,
  MusicNote,
  Person,
  Search,
} from "@mui/icons-material";
import { fetchSuggestions } from "../api/youtube";
import { useSearchHistory } from "../hooks/useSearchHistory";
import type { Channel, Video } from "../lib/types";

interface SearchBarProps {
  onSearch: (query: string) => void;
  onSelectArtist: (channel: Channel) => void;
  initialQuery?: string;
  onFocus?: () => void;
}

type SuggestionOption =
  | { kind: "recent"; key: string; label: string }
  | { kind: "artist"; key: string; label: string; channel: Channel }
  | { kind: "song"; key: string; label: string; video: Video };

const DEBOUNCE_MS = 300;

function groupLabel(option: SuggestionOption): string {
  if (option.kind === "recent") return "Recent";
  if (option.kind === "artist") return "Artists";
  return "Songs";
}

export function SearchBar({
  onSearch,
  onSelectArtist,
  initialQuery = "",
  onFocus,
}: SearchBarProps) {
  const [inputValue, setInputValue] = useState(initialQuery);
  const [options, setOptions] = useState<SuggestionOption[]>([]);
  const { history, record, clear } = useSearchHistory();
  const fetchSeqRef = useRef(0);
  const debounceRef = useRef<number | null>(null);
  const lastSubmitRef = useRef<{ query: string; at: number } | null>(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null)
        window.clearTimeout(debounceRef.current);
    };
  }, []);

  useEffect(() => {
    if (!inputValue.trim()) {
      setOptions(
        history.map((entry) => ({
          kind: "recent",
          key: `recent-${entry.at}`,
          label: entry.query,
        })),
      );
    }
  }, [history, inputValue]);

  const handleInputChange = (
    _event: SyntheticEvent,
    value: string,
    reason: string,
  ) => {
    setInputValue(value);
    if (reason === "reset") return;
    if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);

    const query = value.trim();
    if (!query) {
      fetchSeqRef.current += 1;
      return;
    }

    debounceRef.current = window.setTimeout(() => {
      const seq = fetchSeqRef.current + 1;
      fetchSeqRef.current = seq;
      void fetchSuggestions(query)
        .then((suggestion) => {
          if (seq !== fetchSeqRef.current) return;
          setOptions([
            ...suggestion.channels.map((channel): SuggestionOption => ({
              kind: "artist",
              key: `artist-${channel.id}`,
              label: channel.title,
              channel,
            })),
            ...suggestion.videos.map((video): SuggestionOption => ({
              kind: "song",
              key: `song-${video.id}`,
              label: video.title,
              video,
            })),
          ]);
        })
        .catch(() => {
          if (seq === fetchSeqRef.current) setOptions([]);
        });
    }, DEBOUNCE_MS);
  };

  const submit = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    const now = Date.now();
    if (
      lastSubmitRef.current &&
      lastSubmitRef.current.query === trimmed &&
      now - lastSubmitRef.current.at < 500
    ) {
      return;
    }
    lastSubmitRef.current = { query: trimmed, at: now };
    record(trimmed);
    onSearch(trimmed);
  };

  const handleChange = (
    _event: SyntheticEvent,
    value: string | SuggestionOption | null,
  ) => {
    if (typeof value === "string" || !value) return;
    if (value.kind === "artist") {
      onSelectArtist(value.channel);
      setInputValue("");
      return;
    }
    submit(value.label);
    setInputValue(value.label);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter") {
      submit(inputValue);
    }
  };

  const handleClear = () => {
    fetchSeqRef.current += 1;
    setInputValue("");
    setOptions(
      history.map((entry) => ({
        kind: "recent",
        key: `recent-${entry.at}`,
        label: entry.query,
      })),
    );
  };

  return (
    <Box sx={{ flex: 1, maxWidth: 480, mx: "auto" }}>
      <Autocomplete<SuggestionOption, false, false, true>
        id="search-autocomplete"
        freeSolo
        clearOnBlur={false}
        selectOnFocus={false}
        options={options}
        inputValue={inputValue}
        onInputChange={handleInputChange}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        getOptionLabel={(option) =>
          typeof option === "string" ? option : option.label
        }
        groupBy={groupLabel}
        renderGroup={(params) => (
          <li key={params.key}>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                px: 2,
                py: 0.5,
              }}
            >
              <ListSubheader
                disableSticky
                sx={{ bgcolor: "transparent", p: 0 }}
              >
                {params.group}
              </ListSubheader>
              {params.group === "Recent" && (
                <Button
                  size="small"
                  aria-label="Clear search history"
                  onMouseDown={(event) => {
                    // preventDefault keeps focus in the input so Autocomplete
                    // does not close the popup and drop the click.
                    event.preventDefault();
                    event.stopPropagation();
                    clear();
                  }}
                >
                  Clear
                </Button>
              )}
            </Box>
            {params.children}
          </li>
        )}
        renderOption={(props, option) => (
          <li {...props}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              {option.kind === "artist" ? (
                <Person fontSize="small" color="action" />
              ) : option.kind === "song" ? (
                <MusicNote fontSize="small" color="action" />
              ) : (
                <Search fontSize="small" color="action" />
              )}
              <Box sx={{ minWidth: 0 }}>
                <Box
                  component="span"
                  sx={{
                    display: "block",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {option.label}
                </Box>
                {option.kind === "artist" && (
                  <Box
                    component="span"
                    sx={{
                      display: "block",
                      fontSize: 12,
                      color: "text.secondary",
                    }}
                  >
                    Artist
                  </Box>
                )}
                {option.kind === "song" && (
                  <Box
                    component="span"
                    sx={{
                      display: "block",
                      fontSize: 12,
                      color: "text.secondary",
                    }}
                  >
                    {option.video.channel}
                  </Box>
                )}
              </Box>
            </Box>
          </li>
        )}
        renderInput={(params) => (
          <TextField
            {...params}
            size="small"
            placeholder="What do you want to play?"
            aria-label="Search YouTube"
            onFocus={onFocus}
            slotProps={{
              ...params.slotProps,
              input: {
                ...params.slotProps.input,
                startAdornment: <Search fontSize="small" />,
                endAdornment: inputValue ? (
                  <IconButton
                    size="small"
                    aria-label="Clear search"
                    tabIndex={-1}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      handleClear();
                    }}
                  >
                    <CloseRounded fontSize="small" />
                  </IconButton>
                ) : undefined,
              },
            }}
          />
        )}
      />
    </Box>
  );
}
