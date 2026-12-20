import React from "react";

export function AssignPaginationBar({
  shownFrom,
  shownTo,
  totalCount,
  currentPage,
  totalPages,
  isBusy,
  onPageChange,
}) {
  const visiblePages = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
    (page) =>
      totalPages <= 7 ||
      page === 1 ||
      page === totalPages ||
      Math.abs(page - currentPage) <= 1,
  );

  return (
    <div className="ex-assign__pagination">
      <span className="ex-assign__pagination-info">
        Showing {shownFrom}-{shownTo} of {totalCount} candidates
      </span>

      <button
        type="button"
        disabled={isBusy || currentPage <= 1}
        onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        className="ex-assign__page-nav-btn ex-assign__page-nav-btn--prev"
      >
        Previous
      </button>

      {visiblePages.map((page, index, pages) => (
        <React.Fragment key={page}>
          {index > 0 && page - pages[index - 1] > 1 ? (
            <span className="ex-assign__page-ellipsis">...</span>
          ) : null}
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onPageChange(page)}
            className={`ex-assign__page-num-btn ${
              page === currentPage ? "ex-assign__page-num-btn--active" : ""
            }`}
          >
            {page}
          </button>
        </React.Fragment>
      ))}

      <button
        type="button"
        disabled={isBusy || currentPage >= totalPages}
        onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
        className="ex-assign__page-nav-btn ex-assign__page-nav-btn--next"
      >
        Next
      </button>
    </div>
  );
}
