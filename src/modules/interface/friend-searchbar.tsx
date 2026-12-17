"use client";

import DarkModeToggle from "@/app/stylesheet/theme/theme-toggle-dark-mode";
import {
  handleBouncePressKeyDown,
  handleBouncePressPointerDown
} from "@/lib/client/ui/bounce-press";
import { useFriendSearch } from "@/modules/friends/hooks/user-search";
import type { FriendSearchHeaderProps } from "@/types/types-user";
import { faTimes, faUserGear } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FriendSearchDropdown } from "./user-search-dropdown";

export function FriendSearchHeader({
  onDefaultUserAdded
}: FriendSearchHeaderProps) {
  const router = useRouter();
  const {
    query,
    setQuery,
    results,
    isSearching,
    error,
    requestingIds,
    cancelingIds,
    acceptingIds,
    sendFriendRequest,
    cancelFriendRequest,
    acceptFriendRequest
  } = useFriendSearch();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const listener = (event: MouseEvent) => {
      if (!containerRef.current) return;
      if (!containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", listener);
    return () => document.removeEventListener("mousedown", listener);
  }, [isOpen]);

  const showDropdown =
    isOpen && (query.trim().length > 0 || isSearching || !!error);

  const handleInputFocus = () => setIsOpen(true);

  const handleSearchButtonClick = () => {
    setIsOpen((previous) => !previous);
  };

  const handleSearchClear = () => {
    setQuery("");
    setIsOpen(false);
  };

  const handleAdd = async (userId: number) => {
    const user = results.find((result) => result.id === userId);
    if ((await sendFriendRequest(userId)) && user?.isDefault) {
      await onDefaultUserAdded?.();
    }
  };

  return (
    <div
      className="relative z-50 flex flex-col gap-4 transition-all duration-250"
      ref={containerRef}
    >
      <div className="flex flex-row items-center gap-4">
        <div className="relative flex-1">
          <input
            type="text"
            id="friend-search-header-input"
            name="friendSearchHeader"
            aria-label="Search for friends"
            aria-controls="friend-search-dropdown"
            placeholder="Search a friend"
            autoComplete="off"
            maxLength={10}
            className="input rounded-ui h-14 bg-white/5"
            value={query}
            onChange={(event) => {
              const newQuery = event.target.value;
              setQuery(newQuery);
              if (!newQuery.trim()) {
                setIsOpen(false);
              } else if (!isOpen) {
                setIsOpen(true);
              }
            }}
            onFocus={handleInputFocus}
          />
          {query && (
            <button
              type="button"
              className="absolute top-1/2 right-0 flex [transform:translateY(-50%)] items-center border-none"
              onClick={handleSearchClear}
              onPointerDown={handleBouncePressPointerDown}
              onKeyDown={handleBouncePressKeyDown}
              aria-label="Clear search"
            >
              <FontAwesomeIcon
                aria-hidden="true"
                icon={faTimes}
                className="btn rounded-tl-none rounded-bl-none border-none"
              />
            </button>
          )}
        </div>

        <div className="flex shrink-0 gap-4">
          <button
            type="button"
            className="btn"
            onClick={() => router.push("/settings")}
            onPointerDown={handleBouncePressPointerDown}
            onKeyDown={handleBouncePressKeyDown}
            aria-label="Open settings"
          >
            <FontAwesomeIcon
              aria-hidden="true"
              icon={faUserGear}
              className=""
            />
          </button>
          <DarkModeToggle />
        </div>
      </div>

      {showDropdown && (
        <div
          id="friend-search-dropdown"
          role="region"
          aria-label="Friend search results"
          className="scrollbar-hide dropdown glass max-h-80 w-full overflow-y-auto"
        >
          <FriendSearchDropdown
            query={query}
            results={results}
            isSearching={isSearching}
            error={error}
            requestingIds={requestingIds}
            cancelingIds={cancelingIds}
            acceptingIds={acceptingIds}
            onAdd={(userId) => {
              void handleAdd(userId);
            }}
            onCancel={cancelFriendRequest}
            onAccept={acceptFriendRequest}
          />
        </div>
      )}
    </div>
  );
}
