"use client";

import { Search, Sparkles } from "lucide-react";
import { useMemo, useState, useCallback, useRef, useEffect } from "react";

export type SearchItem = {
    id: string;
    label: string;
    shortcut?: string;
    href?: string;
};

type CommandSearchProps = {
    items: SearchItem[];
    placeholder?: string;
    emptyLabel?: string;
    onSelect?: (item: SearchItem) => void;
    onInputChange?: (value: string) => void;
    className?: string;
};

export function CommandSearch({
    items,
    placeholder = "Search or ask anything…",
    emptyLabel = "No results found.",
    onSelect,
    onInputChange,
    className = "",
}: CommandSearchProps) {
    const [query, setQuery] = useState("");
    const [activeIndex, setActiveIndex] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);

    const filtered = useMemo(() => {
        const trimmed = query.trim().toLowerCase();
        if (!trimmed) return items;
        return items.filter((item) => item.label.toLowerCase().includes(trimmed));
    }, [items, query]);

    const handleChange = useCallback(
        (value: string) => {
            setQuery(value);
            setActiveIndex(0);
            onInputChange?.(value);
        },
        [onInputChange]
    );

    const handleSelect = useCallback(
        (item: SearchItem) => {
            setQuery("");
            setActiveIndex(0);
            onSelect?.(item);
            inputRef.current?.blur();
        },
        [onSelect]
    );

    const handleKeyDown = useCallback(
        (event: React.KeyboardEvent<HTMLInputElement>) => {
            if (filtered.length === 0) return;
            if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveIndex((prev) => (prev + 1) % filtered.length);
            } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
            } else if (event.key === "Enter") {
                event.preventDefault();
                handleSelect(filtered[activeIndex]);
            } else if (event.key === "Escape") {
                setQuery("");
                setActiveIndex(0);
                inputRef.current?.blur();
            }
        },
        [filtered, activeIndex, handleSelect]
    );

    useEffect(() => {
        setActiveIndex((prev) => Math.min(prev, Math.max(0, filtered.length - 1)));
    }, [filtered.length]);

    return (
        <div className={`w-full rounded-xl border border-hairline bg-surface shadow-floating ${className}`}>
            <div className="flex items-center gap-3 border-b border-hairline px-4 py-3">
                <Search size={18} className="text-secondary" aria-hidden="true" />
                <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={(e) => handleChange(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={placeholder}
                    className="flex-1 bg-transparent text-primary placeholder:text-secondary outline-none"
                    aria-label={placeholder}
                    aria-autocomplete="list"
                    aria-controls="command-search-listbox"
                    aria-activedescendant={
                        filtered[activeIndex] ? `command-search-item-${filtered[activeIndex].id}` : undefined
                    }
                />
                <Sparkles size={16} className="text-forest" aria-hidden="true" />
            </div>
            <ul
                id="command-search-listbox"
                role="listbox"
                className="max-h-72 overflow-auto py-2"
                aria-label="Search results"
            >
                {filtered.length === 0 ? (
                    <li className="px-4 py-6 text-center text-sm text-secondary" role="status">
                        {emptyLabel}
                    </li>
                ) : (
                    filtered.map((item, index) => (
                        <li
                            key={item.id}
                            id={`command-search-item-${item.id}`}
                            role="option"
                            aria-selected={index === activeIndex}
                            className={`mx-2 flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors ${
                                index === activeIndex
                                    ? "bg-subtle text-primary"
                                    : "text-secondary hover:bg-subtle/50"
                            }`}
                            onClick={() => handleSelect(item)}
                            onMouseEnter={() => setActiveIndex(index)}
                        >
                            <span>{item.label}</span>
                            {item.shortcut ? (
                                <kbd className="rounded border border-hairline bg-canvas px-1.5 py-0.5 text-xs text-secondary">
                                    {item.shortcut}
                                </kbd>
                            ) : null}
                        </li>
                    ))
                )}
            </ul>
        </div>
    );
}
