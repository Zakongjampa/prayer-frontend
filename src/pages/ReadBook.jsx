import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bookmark,
  Heart,
  Minus,
  Plus,
} from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import ReadingFontSelector from "../components/ReadingFontSelector";
import VerseMarkdown from "../components/VerseMarkdown";
import useReadingFont from "../hooks/useReadingFont";
import {
  getPublishedBook,
  getPublishedPage,
  getPublishedPages,
} from "../services/booksService";
import {
  createBookmark,
  deleteBookmark,
  getAllBookmarks,
} from "../services/bookmarksService";
import {
  getFavoriteBookIds,
  putFavoriteBook,
  removeFavoriteBook,
} from "../services/favoritesService";
import "./Home.css";

const PAGE_SIZE = 1;
const BOOKMARK_JUMP_PAGE_SIZE = 100;

function getBookPageSummaries(response, pageSize = PAGE_SIZE) {
  if (Array.isArray(response)) {
    return {
      items: response,
      totalPages: response.length,
      allItems: true,
    };
  }

  if (response && typeof response === "object") {
    const items = Array.isArray(response.content)
      ? response.content
      : Array.isArray(response.items)
        ? response.items
        : null;

    if (items) {
      const metadata = response.page ?? response;
      const totalPages = Number.isInteger(metadata.totalPages)
        ? metadata.totalPages
        : Number.isFinite(metadata.totalElements)
          ? Math.ceil(metadata.totalElements / pageSize)
          : null;
      return { items, totalPages, allItems: false };
    }
  }

  throw new Error("The book pages service returned an unexpected response.");
}

async function findBookPageIndex(bookId, pageNumber) {
  let listPage = 0;

  while (true) {
    const response = await getPublishedPages(bookId, {
      page: listPage,
      size: BOOKMARK_JUMP_PAGE_SIZE,
    });
    const result = getBookPageSummaries(response, BOOKMARK_JUMP_PAGE_SIZE);
    const index = result.items.findIndex((item) => item.pageNumber === pageNumber);

    if (index >= 0) {
      return result.allItems ? index : listPage * BOOKMARK_JUMP_PAGE_SIZE + index;
    }
    if (
      result.allItems ||
      (result.totalPages != null && listPage + 1 >= result.totalPages) ||
      result.items.length < BOOKMARK_JUMP_PAGE_SIZE
    ) {
      throw new Error(`Page ${pageNumber} is no longer available in this book.`);
    }
    listPage += 1;
  }
}

export default function ReadBook({ userId }) {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const pageNumberParam = searchParams.get("pageNumber");
  const requestedPageNumber = /^[1-9]\d*$/.test(pageNumberParam ?? "")
    ? Number(pageNumberParam)
    : null;
  const validRequestedPageNumber = Number.isSafeInteger(requestedPageNumber)
    ? requestedPageNumber
    : null;
  const { font, selectFont } = useReadingFont();
  const [bookResult, setBookResult] = useState({
    id: null,
    book: null,
    error: null,
  });
  const [page, setPage] = useState(0);
  const [pageJumpResult, setPageJumpResult] = useState({
    bookId: null,
    pageNumber: null,
    index: null,
    error: null,
  });
  const [pageResult, setPageResult] = useState({
    id: null,
    index: null,
    bookPage: null,
    totalPages: null,
    error: null,
  });
  const [fontSize, setFontSize] = useState(20);
  const [favoriteIdsResult, setFavoriteIdsResult] = useState({
    userId: null,
    bookId: null,
    ids: [],
    error: null,
  });
  const [favoriteMutation, setFavoriteMutation] = useState({
    bookId: null,
    loading: false,
    error: null,
  });
  const [bookmarksResult, setBookmarksResult] = useState({
    userId: null,
    bookId: null,
    pageNumbers: [],
    error: null,
  });
  const [bookmarkMutation, setBookmarkMutation] = useState({
    userId: null,
    bookId: null,
    pageNumber: null,
    loading: false,
    error: null,
  });
  const [bookmarkRefreshKey, setBookmarkRefreshKey] = useState(0);
  const [bookmarksReloading, setBookmarksReloading] = useState(false);
  const pageJumpResolved =
    pageJumpResult.bookId === id &&
    pageJumpResult.pageNumber === validRequestedPageNumber;
  const activePage = validRequestedPageNumber == null
    ? page
    : pageJumpResolved ? pageJumpResult.index : null;

  useEffect(() => {
    if (validRequestedPageNumber == null) return;
    let active = true;

    findBookPageIndex(id, validRequestedPageNumber)
      .then((index) => {
        if (active) {
          setPageJumpResult({
            bookId: id,
            pageNumber: validRequestedPageNumber,
            index,
            error: null,
          });
        }
      })
      .catch((error) => {
        if (active) {
          setPageJumpResult({
            bookId: id,
            pageNumber: validRequestedPageNumber,
            index: null,
            error: error.message || "Could not open this bookmarked page.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [id, validRequestedPageNumber]);

  useEffect(() => {
    let active = true;

    getPublishedBook(id)
      .then((book) => {
        if (active) setBookResult({ id, book, error: null });
      })
      .catch((error) => {
        if (active) {
          setBookResult({
            id,
            book: null,
            error: `Failed to fetch the book: ${error.message}`,
          });
        }
      });

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    let active = true;

    if (userId == null) return;

    getFavoriteBookIds()
      .then((ids) => {
        if (!Array.isArray(ids)) {
          throw new Error("The favorites service returned an unexpected response.");
        }
        if (active) {
          setFavoriteIdsResult({ userId, bookId: id, ids, error: null });
        }
      })
      .catch((error) => {
        if (active) {
          setFavoriteIdsResult({
            userId,
            bookId: id,
            ids: [],
            error: error.message || "Failed to fetch your favorite books.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [id, userId]);

  useEffect(() => {
    if (userId == null) return;
    let active = true;

    getAllBookmarks()
      .then((bookmarks) => {
        if (!active) return;
        const pageNumbers = bookmarks
          .filter((bookmark) => String(bookmark.bookId) === id)
          .map((bookmark) => bookmark.pageNumber)
          .filter((number) => Number.isInteger(number) && number > 0);
        setBookmarksResult({
          userId,
          bookId: id,
          pageNumbers: [...new Set(pageNumbers)].sort((a, b) => a - b),
          error: null,
        });
      })
      .catch((error) => {
        if (active) {
          setBookmarksResult({
            userId,
            bookId: id,
            pageNumbers: [],
            error: error.message || "Failed to load your bookmarks.",
          });
        }
      })
      .finally(() => {
        if (active) setBookmarksReloading(false);
      });

    return () => {
      active = false;
    };
  }, [id, userId, bookmarkRefreshKey]);

  useEffect(() => {
    if (activePage == null) return;
    let active = true;

    getPublishedPages(id, { page: activePage, size: PAGE_SIZE })
      .then((response) => {
        const result = getBookPageSummaries(response);
        const summary = result.allItems
          ? result.items[activePage]
          : result.items[0];

        if (!summary) {
          if (active) {
            setPageResult({
              id,
              index: activePage,
              bookPage: null,
              totalPages: result.totalPages,
              error: null,
            });
          }
          return null;
        }

        if (!Number.isInteger(summary.pageNumber)) {
          throw new Error("The book page summary did not include a page number.");
        }

        return getPublishedPage(id, summary.pageNumber).then((bookPage) => {
          if (active) {
            setPageResult({
              id,
              index: activePage,
              bookPage,
              totalPages: result.totalPages,
              error: null,
            });
          }
        });
      })
      .catch((error) => {
        if (active) {
          setPageResult({
            id,
            index: activePage,
            bookPage: null,
            totalPages: null,
            error: error.message || "Failed to fetch this book page.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [id, activePage]);

  useEffect(() => {
    if (activePage == null) return;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [activePage]);

  const bookLoading = bookResult.id !== id;
  const book = bookLoading ? null : bookResult.book;
  const bookError = bookLoading ? null : bookResult.error;
  const pageJumpError = pageJumpResolved ? pageJumpResult.error : null;
  const pageLoading = !pageJumpError &&
    (activePage == null || pageResult.id !== id || pageResult.index !== activePage);
  const bookPage = pageLoading || pageJumpError ? null : pageResult.bookPage;
  const pageError = pageJumpError || (pageLoading ? null : pageResult.error);
  const totalPages = pageLoading || pageJumpError ? null : pageResult.totalPages;
  const title = book?.title || book?.name || "Untitled book";
  const pageNumber = bookPage?.pageNumber ?? validRequestedPageNumber ?? (activePage ?? 0) + 1;
  const pagePosition = activePage == null ? null : activePage + 1;
  const pageStatus = totalPages == null
    ? `Page ${pageNumber}`
    : pageNumber === pagePosition
      ? `Page ${pageNumber} of ${totalPages}`
      : `Page ${pageNumber} (${pagePosition} of ${totalPages})`;
  const pageContent = bookPage?.content ?? bookPage?.text ?? "";
  const hasNextPage =
    totalPages == null ? Boolean(bookPage) : activePage + 1 < totalPages;
  const favoritesLoading =
    userId != null &&
    (favoriteIdsResult.userId !== userId || favoriteIdsResult.bookId !== id);
  const isFavorite =
    favoriteIdsResult.userId === userId &&
    favoriteIdsResult.bookId === id &&
    favoriteIdsResult.ids.some((favoriteId) => String(favoriteId) === id);
  const favoriteMutationLoading =
    favoriteMutation.bookId === id && favoriteMutation.loading;
  const favoriteError =
    (favoriteIdsResult.userId === userId &&
      favoriteIdsResult.bookId === id &&
      favoriteIdsResult.error) ||
    (favoriteMutation.bookId === id && favoriteMutation.error);
  const bookmarksLoading = userId != null &&
    (bookmarksResult.userId !== userId || bookmarksResult.bookId !== id || bookmarksReloading);
  const bookmarkedPageNumbers =
    bookmarksResult.userId === userId && bookmarksResult.bookId === id
      ? bookmarksResult.pageNumbers
      : [];
  const isBookmarked = bookPage != null &&
    bookmarkedPageNumbers.includes(bookPage.pageNumber);
  const bookmarkMutationLoading = bookmarkMutation.userId === userId &&
    bookmarkMutation.bookId === id && bookmarkMutation.loading;
  const bookmarkError =
    (bookmarksResult.userId === userId && bookmarksResult.bookId === id &&
      bookmarksResult.error) ||
    (bookmarkMutation.userId === userId && bookmarkMutation.bookId === id &&
      bookmarkMutation.pageNumber === bookPage?.pageNumber &&
      bookmarkMutation.error);

  const goToPageIndex = (index) => {
    setPage(index);
    if (validRequestedPageNumber != null) {
      setSearchParams({}, { replace: true });
    }
  };

  const handleBookmarkToggle = async () => {
    if (userId == null || !bookPage || bookmarksLoading ||
        bookmarksResult.error || bookmarkMutationLoading) return;

    const number = bookPage.pageNumber;
    setBookmarkMutation({ userId, bookId: id, pageNumber: number, loading: true, error: null });

    try {
      if (isBookmarked) {
        await deleteBookmark(id, number);
      } else {
        await createBookmark(id, number);
      }

      setBookmarksResult((current) => {
        if (current.userId !== userId || current.bookId !== id) return current;
        const pageNumbers = isBookmarked
          ? current.pageNumbers.filter((pageNumber) => pageNumber !== number)
          : [...new Set([...current.pageNumbers, number])].sort((a, b) => a - b);
        return { ...current, pageNumbers };
      });
      setBookmarkMutation({ userId, bookId: id, pageNumber: number, loading: false, error: null });
    } catch (error) {
      setBookmarkMutation({
        userId,
        bookId: id,
        pageNumber: number,
        loading: false,
        error: error.message || "Could not update this page's bookmark.",
      });
    }
  };

  const handleFavoriteToggle = async () => {
    setFavoriteMutation({ bookId: id, loading: true, error: null });
    try {
      if (isFavorite) {
        await removeFavoriteBook(id);
      } else {
        await putFavoriteBook(id);
      }

      setFavoriteIdsResult((current) => {
        const currentIds =
          current.userId === userId && current.bookId === id ? current.ids : [];
        const ids = isFavorite
          ? currentIds.filter((favoriteId) => String(favoriteId) !== id)
          : [...currentIds, id];
        return { userId, bookId: id, ids, error: null };
      });
      setFavoriteMutation({ bookId: id, loading: false, error: null });
    } catch (error) {
      setFavoriteMutation({
        bookId: id,
        loading: false,
        error: error.message || "Failed to update this book's favorite status.",
      });
    }
  };

  if (bookLoading || bookError || !book) {
    const error = bookError;
    return (
      <main className="mx-auto min-h-screen w-full max-w-5xl px-4 py-6 text-[#f4e9d2] sm:px-6 lg:px-8">
        <Link
          className="inline-flex items-center gap-2 !text-[#d3a77c] !no-underline hover:!text-[#f4e9d2]"
          to="/books"
        >
          <ArrowLeft size={17} aria-hidden="true" />
          Back to books
        </Link>
        <div
          className={`home-paper-texture mt-8 rounded-3xl border border-[#fff6e08c] bg-[#ead8b5] p-8 text-[#5f4738] sm:p-12 ${error ? "text-[#8b3029]" : ""}`}
          role={error ? "alert" : "status"}
        >
          {bookLoading ? "Opening your book..." : error || "Book not found."}
        </div>
      </main>
    );
  }

  return (
    <main className="motion-page mx-auto min-h-screen w-full max-w-5xl px-1 pb-4 text-[#f4e9d2] sm:px-6 sm:pb-10 lg:px-8">
      <header className="-mx-1 mb-4 border-b border-[#eed8b333] bg-[#2a1619]/95 px-1 py-2 sm:-mx-6 sm:mb-8 sm:px-6 sm:py-4 lg:-mx-8 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <div className="flex items-center justify-between gap-3">
            <Link
              className="inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold !text-[#d3a77c] !no-underline transition hover:bg-[#eed8b317] hover:!text-[#f4e9d2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d3a77c]"
              to="/books"
            >
              <ArrowLeft size={17} aria-hidden="true" />
              Library
            </Link>
            <span aria-live="polite" className="whitespace-nowrap text-sm text-[#f4e9d2b8]">
              {pageStatus}
            </span>
          </div>
          <div className="mt-3 text-center">
            <h1 className="mb-1 break-words text-lg font-semibold tracking-tight sm:text-xl" id="book-reader-title">{title}</h1>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
              {book.author && (
                <p className="text-sm text-[#f4e9d2a6]">{book.author}</p>
              )}
            </div>
            {favoriteError && (
              <p className="mt-2 text-sm text-[#ffb8a8]" role="alert">
                {favoriteError}
              </p>
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#eed8b333] pt-3">
            <ReadingFontSelector value={font.id} onChange={selectFont} />
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-full border border-[#eed8b352] bg-[#eed8b30e] p-1" role="group" aria-label="Text size">
                <button
                  className="inline-flex size-9 items-center justify-center rounded-full text-[#f4e9d2] transition hover:bg-[#eed8b329] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d3a77c] disabled:cursor-not-allowed disabled:opacity-40"
                  type="button"
                  aria-label="Decrease text size"
                  onClick={() => setFontSize((size) => Math.max(16, size - 2))}
                  disabled={fontSize <= 16}
                >
                  <Minus size={18} aria-hidden="true" />
                </button>
                <span className="min-w-11 text-center text-xs font-semibold tabular-nums text-[#f4e9d2]" aria-live="polite">{fontSize}px</span>
                <button
                  className="inline-flex size-9 items-center justify-center rounded-full text-[#f4e9d2] transition hover:bg-[#eed8b329] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d3a77c] disabled:cursor-not-allowed disabled:opacity-40"
                  type="button"
                  aria-label="Increase text size"
                  onClick={() => setFontSize((size) => Math.min(28, size + 2))}
                  disabled={fontSize >= 28}
                >
                  <Plus size={18} aria-hidden="true" />
                </button>
              </div>
              {userId != null ? (
                <button
                  className="motion-heart motion-press inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#eed8b352] bg-[#783b30] px-4 text-sm font-semibold text-[#fff7ea] transition hover:bg-[#5f2d26] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d3a77c] disabled:cursor-not-allowed disabled:opacity-50"
                  type="button"
                  onClick={handleFavoriteToggle}
                  aria-label={favoritesLoading ? "Checking favorite status" : favoriteMutationLoading ? "Saving favorite status" : isFavorite ? `Remove ${title} from favorites` : `Add ${title} to favorites`}
                  aria-pressed={isFavorite}
                  disabled={favoritesLoading || favoriteMutationLoading}
                >
                  <Heart size={18} fill={isFavorite ? "currentColor" : "none"} aria-hidden="true" />
                  {isFavorite ? "Favorited" : "Favorite"}
                </button>
              ) : (
                <Link to="/login" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#eed8b352] px-4 text-sm font-semibold !text-[#f4e9d2] !no-underline transition hover:bg-[#eed8b317] hover:!text-[#fff7ea]">
                  <Heart size={18} aria-hidden="true" />
                  Sign in to favorite
                </Link>
              )}
            </div>
          </div>
          {totalPages > 0 && (
            <div
              className="mt-4 h-1 overflow-hidden rounded-full bg-[#eed8b31f]"
              role="progressbar"
              aria-label="Reading progress"
              aria-valuemin={1}
              aria-valuemax={totalPages}
              aria-valuenow={Math.min(activePage + 1, totalPages)}
            >
              <div
                className="h-full rounded-full bg-[#d3a77c] transition-[width] duration-300 motion-reduce:transition-none"
                style={{
                  width: `${Math.min(100, ((activePage + 1) / totalPages) * 100)}%`,
                }}
              />
            </div>
          )}
          {userId != null && (
            <div className="mt-3 text-sm">
              {bookmarksLoading ? (
                <p className="mb-0 text-[#f4e9d2a6]" role="status">Loading your bookmarks...</p>
              ) : (
                <>
                  {bookmarkError && (
                    <div className="flex flex-wrap items-center gap-2 text-[#ffb8a8]" role="alert">
                      <span>{bookmarkError}</span>
                      {bookmarksResult.error && (
                        <button
                          className="rounded-full border border-[#ffb8a866] px-3 py-1 font-semibold transition hover:bg-[#ffb8a81a]"
                          type="button"
                          onClick={() => {
                            setBookmarksReloading(true);
                            setBookmarkRefreshKey((key) => key + 1);
                          }}
                        >
                          Retry
                        </button>
                      )}
                    </div>
                  )}
                  {bookmarkedPageNumbers.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#f4e9d2b8]">Bookmarked pages</span>
                      {bookmarkedPageNumbers.map((number) => (
                        <button
                          key={number}
                          className={`rounded-full border border-[#eed8b352] px-3 py-1.5 font-semibold text-[#f4e9d2] transition hover:bg-[#eed8b317] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d3a77c] ${bookPage?.pageNumber === number ? "bg-[#783b30]" : ""}`}
                          type="button"
                          aria-current={bookPage?.pageNumber === number ? "page" : undefined}
                          onClick={() => {
                            if (bookPage?.pageNumber !== number) {
                              setSearchParams({ pageNumber: String(number) });
                            }
                          }}
                        >
                          Page {number}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </header>

      <section
        className="mx-auto max-w-4xl"
        aria-labelledby="book-reader-title"
      >
        {book.description && (
          <details className="mb-5 rounded-xl border border-[#eed8b333] px-4 py-3 text-sm text-[#f4e9d2b8]">
            <summary className="cursor-pointer font-semibold text-[#d3a77c]">
              About this book
            </summary>
            <p className="mt-3 leading-6">{book.description}</p>
          </details>
        )}

        {pageLoading ? (
          <p
            className="rounded-2xl border border-[#eed8b333] bg-[#eed8b30e] p-6 text-center text-[#f4e9d2b8]"
            role="status"
          >
            Loading page {pageNumber}...
          </p>
        ) : pageError ? (
          <div className="rounded-2xl border border-[#ffb8a833] bg-[#a8323210] p-6 text-[#ffb8a8]" role="alert">
            <p>{pageError}</p>
            {pageJumpError && (
              <button
                className="rounded-full border border-[#ffb8a866] px-4 py-2 font-semibold transition hover:bg-[#ffb8a81a]"
                type="button"
                onClick={() => goToPageIndex(0)}
              >
                Start at the first page
              </button>
            )}
          </div>
        ) : !bookPage ? (
          <p className="rounded-2xl border border-[#eed8b333] bg-[#eed8b30e] p-6 text-center text-[#f4e9d2a6]">
            No pages are available for this book yet.
          </p>
        ) : (
          <article className="home-manuscript-texture motion-panel overflow-hidden rounded-2xl border border-[#fff6e08c] bg-[#f4e8cf] text-[#4d372b] shadow-[0_22px_55px_rgba(8,3,4,0.22)] sm:rounded-[1.75rem]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#6f4c2f24] px-3 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#8c765f] sm:px-8 sm:py-4 sm:tracking-[0.18em]">
              <span className="inline-flex items-center gap-2">
                <BookOpen size={16} aria-hidden="true" />
                Reading page
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <span>Page {pageNumber}</span>
                {userId != null ? (
                  <button
                    className="motion-press inline-flex min-h-9 items-center gap-2 rounded-full border border-[#9b463566] bg-[#fff9ed] px-3 text-xs font-semibold normal-case tracking-normal text-[#783b30] transition hover:bg-[#f4e2cc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9b4635] disabled:cursor-not-allowed disabled:opacity-50"
                    type="button"
                    onClick={handleBookmarkToggle}
                    aria-label={isBookmarked ? `Remove bookmark from page ${pageNumber}` : `Bookmark page ${pageNumber}`}
                    aria-pressed={isBookmarked}
                    disabled={bookmarksLoading || !!bookmarksResult.error || bookmarkMutationLoading}
                  >
                    <Bookmark size={16} fill={isBookmarked ? "currentColor" : "none"} aria-hidden="true" />
                    {bookmarkMutationLoading ? "Saving..." : isBookmarked ? "Bookmarked" : "Bookmark page"}
                  </button>
                ) : (
                  <Link to="/login" className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[#9b463566] px-3 !text-[#783b30] !no-underline transition hover:bg-[#f4e2cc]">
                    <Bookmark size={16} aria-hidden="true" />
                    Sign in to bookmark
                  </Link>
                )}
              </div>
            </div>
            <div className="px-3 py-5 sm:px-10 sm:py-12 lg:px-16 lg:py-16">
              {pageContent ? (
                <div
                  className="mx-auto max-w-3xl text-[#4d372b] [&_a]:text-[#8d3c2d] [&_a]:underline [&_blockquote]:my-6 sm:[&_blockquote]:my-8 [&_blockquote]:border-l-2 [&_blockquote]:border-[#9b4635] [&_blockquote]:pl-4 sm:[&_blockquote]:pl-5 [&_blockquote]:italic [&_h1]:mb-5 [&_h1]:mt-8 sm:[&_h1]:mt-10 [&_h1]:text-3xl [&_h1]:font-semibold [&_h2]:mb-4 [&_h2]:mt-7 sm:[&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:font-semibold [&_li]:mb-2 [&_ol]:my-5 sm:[&_ol]:my-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:my-5 sm:[&_ul]:my-6 [&_ul]:list-disc [&_ul]:pl-6"
                  style={{
                    fontFamily: font.family,
                    fontSize: `${fontSize}px`,
                  }}
                >
                  <VerseMarkdown>{pageContent}</VerseMarkdown>
                </div>
              ) : (
                <p className="text-center text-[#766253]">
                  This page does not have any text yet.
                </p>
              )}
            </div>
          </article>
        )}

        {bookPage && (
          <nav
            aria-label="Book page navigation"
            className="mt-3 flex items-center justify-between gap-2 sm:mt-6 sm:gap-3"
          >
            <button
              className="inline-flex size-10 items-center justify-center gap-2 rounded-full border border-[#eed8b352] text-sm font-semibold text-[#f4e9d2] transition hover:bg-[#eed8b317] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d3a77c] disabled:cursor-not-allowed disabled:opacity-40 sm:size-auto sm:px-5 sm:py-2.5"
              type="button"
              aria-label="Previous page"
              onClick={() => goToPageIndex(activePage - 1)}
              disabled={activePage === 0 || pageLoading}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Previous</span>
            </button>
            <span
              aria-live="polite"
              className="whitespace-nowrap text-xs text-[#f4e9d2b8] sm:text-sm"
            >
              {pageStatus}
            </span>
            <button
              className="inline-flex size-10 items-center justify-center gap-2 rounded-full bg-[#783b30] text-sm font-semibold text-[#fff7ea] shadow-[0_7px_18px_rgba(74,31,25,0.18)] transition hover:bg-[#5f2d26] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bd795e] disabled:cursor-not-allowed disabled:opacity-40 sm:size-auto sm:px-5 sm:py-2.5"
              type="button"
              aria-label="Next page"
              onClick={() => goToPageIndex(activePage + 1)}
              disabled={!hasNextPage || pageLoading}
            >
              <span className="sr-only sm:not-sr-only">Next</span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </nav>
        )}
      </section>
    </main>
  );
}
